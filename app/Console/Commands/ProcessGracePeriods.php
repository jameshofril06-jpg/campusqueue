<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use App\Models\Ticket;
use App\Models\QueueEvent;
use App\Models\GraceRule;

class ProcessGracePeriods extends Command
{
    protected $signature = 'queue:process-grace';
    protected $description = 'Expire CALLED tickets whose grace ended: bump back 5 places, or cancel on second miss';

    public function handle()
    {
        $rule = GraceRule::first();
        $bumpPositions = $rule ? $rule->bump_back_positions : 5;

        $expired = Ticket::where('state', 'CALLED')
            ->whereNotNull('grace_expires_at')
            ->where('grace_expires_at', '<=', now())
            ->get();

        foreach ($expired as $ticket) {
            DB::transaction(function () use ($ticket, $bumpPositions) {
                $oldState = $ticket->state;

                // Count prior bumps for this ticket
                $priorBumps = QueueEvent::where('ticket_id', $ticket->ticket_id)
                    ->where('to_state', 'BUMPED')
                    ->count();

                if ($priorBumps >= 1) {
                    // Second miss — cancel
                    $ticket->state = 'CANCELLED';
                    $ticket->session_id = null;
                    $ticket->grace_expires_at = null;
                    $ticket->save();

                    QueueEvent::create([
                        'ticket_id' => $ticket->ticket_id,
                        'from_state' => $oldState,
                        'to_state' => 'CANCELLED',
                        'actor_id' => null,
                        'timestamp' => now(),
                        'reason' => 'Missed grace period twice — automatic cancellation',
                    ]);

                    $this->info("A-{$ticket->sequence_no} CANCELLED (second miss)");
                    return;
                }

                // First miss — bump back 5 places behind now-serving
                $nowServing = Ticket::where('state', 'CALLED')
                    ->where('ticket_id', '!=', $ticket->ticket_id)
                    ->orderBy('sequence_no', 'ASC')
                    ->first();

                $referenceSeq = $nowServing ? $nowServing->sequence_no : 0;
                $newSeq = $referenceSeq + $bumpPositions;

                // Shift waiting tickets at or after newSeq right to make room
                Ticket::where('state', 'WAITING')
                    ->where('sequence_no', '>=', $newSeq)
                    ->increment('sequence_no');

                $ticket->state = 'BUMPED';
                $ticket->session_id = null;
                $ticket->grace_expires_at = null;
                $ticket->save();

                QueueEvent::create([
                    'ticket_id' => $ticket->ticket_id,
                    'from_state' => $oldState,
                    'to_state' => 'BUMPED',
                    'actor_id' => null,
                    'timestamp' => now(),
                    'reason' => "Grace expired — bumped back {$bumpPositions} positions",
                ]);

                $ticket->state = 'WAITING';
                $ticket->sequence_no = $newSeq;
                $ticket->save();

                QueueEvent::create([
                    'ticket_id' => $ticket->ticket_id,
                    'from_state' => 'BUMPED',
                    'to_state' => 'WAITING',
                    'actor_id' => null,
                    'timestamp' => now(),
                    'reason' => "Re-queued at position {$newSeq}",
                ]);

                $this->info("A-{$ticket->sequence_no} BUMPED BACK to {$newSeq}");
            });
        }

        $this->info("Grace check complete. {$expired->count()} ticket(s) processed.");
    }
}