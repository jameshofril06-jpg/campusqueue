<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use App\Models\Ticket;
use App\Models\QueueEvent;
use App\Models\GraceRule;
use App\Models\Student;
use App\Models\CashierSession;
use App\Services\QrSecurityService;

class QueueController extends Controller
{
    public function issueTicket(Request $request)
    {
        $request->validate([
            'channel' => 'required|in:WEB,KIOSK,CASHIER',
            'service_type_id' => 'required|integer',
            'student_id' => 'required_if:channel,WEB|nullable|string|max:20',
            'guest_name' => 'required_if:channel,WEB,KIOSK|nullable|string|max:100',
            'mobile_number' => 'required_if:channel,WEB|nullable|string|max:15',
            'priority_level' => 'sometimes|in:NORMAL,PWD_SENIOR',
        ]);

        if ($request->channel === 'KIOSK' && empty($request->guest_name)) {
            return response()->json(['message' => 'Name is required for kiosk tickets.'], 422);
        }

        if ($request->student_id) {
            $recentCancelled = Ticket::where('student_id', $request->student_id)
                ->where('state', 'CANCELLED')
                ->where('updated_at', '>=', now()->subHours(8))
                ->exists();

            if ($recentCancelled) {
                return response()->json([
                    'message' => 'Your previous ticket expired due to missed grace period. You may issue a new ticket after 8 hours.'
                ], 429);
            }
        }

        try {
            if ($request->student_id) {
                $student = Student::firstOrCreate(
                    ['student_id' => $request->student_id],
                    [
                        'name' => $request->guest_name ?: $request->student_id,
                        'mobile_number' => $request->mobile_number,
                        'push_subscription' => null,
                    ]
                );
                if ($request->mobile_number && !$student->mobile_number) {
                    $student->mobile_number = $request->mobile_number;
                    $student->save();
                }
            }

            $ticket = DB::transaction(function () use ($request) {
                $lastTicket = Ticket::lockForUpdate()->orderBy('sequence_no', 'desc')->first();
                $nextSeq = $lastTicket ? $lastTicket->sequence_no + 1 : 1;

                return Ticket::create([
                    'sequence_no' => $nextSeq,
                    'channel' => $request->channel,
                    'state' => 'WAITING',
                    'priority_level' => $request->priority_level ?? 'NORMAL',
                    'student_id' => $request->student_id ?: null,
                    'guest_name' => in_array($request->channel, ['KIOSK', 'WEB']) ? $request->guest_name : null,
                    'service_type_id' => $request->service_type_id,
                    'qr_encryption_key' => bin2hex(random_bytes(32)),
                ]);
            });

            QueueEvent::create([
                'ticket_id' => $ticket->ticket_id,
                'from_state' => null,
                'to_state' => 'WAITING',
                'actor_id' => null,
                'timestamp' => now(),
            ]);

            $qrService = new QrSecurityService();
            $qrPayload = $qrService->generateQrPayload($ticket);

            return response()->json([
                'message' => 'Ticket issued successfully',
                'ticket' => $ticket,
                'qr_payload' => $qrPayload,
            ], 201);

        } catch (\Exception $e) {
            \Log::error('issueTicket failed: ' . $e->getMessage());
            return response()->json(['message' => 'Error issuing ticket', 'error' => $e->getMessage()], 500);
        }
    }

    public function callNextTicket(Request $request)
    {
        $request->validate([
            'session_id' => 'required|integer',
            'cashier_id' => 'required|integer',
        ]);

        try {
            CashierSession::firstOrCreate(
                ['session_id' => $request->session_id],
                [
                    'window_no' => $request->session_id === 1 ? 1 : 2,
                    'scanner_id' => 'SCANNER-00' . $request->session_id,
                    'cashier_id' => $request->cashier_id,
                    'is_offline_mode' => false,
                ]
            );

            $alreadyCalled = Ticket::where('state', 'CALLED')
                ->where('session_id', $request->session_id)
                ->exists();

            if ($alreadyCalled) {
                return response()->json([
                    'message' => 'You already have a called ticket at this window. Complete or cancel it first.'
                ], 409);
            }

            $result = DB::transaction(function () use ($request) {
                $nextTicket = Ticket::where('state', 'WAITING')
                    ->orderByRaw("CASE WHEN priority_level = 'PWD_SENIOR' THEN 1 ELSE 2 END ASC")
                    ->orderBy('sequence_no', 'ASC')
                    ->lockForUpdate()
                    ->first();

                if (!$nextTicket) {
                    return null;
                }

                $oldState = $nextTicket->state;
                $nextTicket->state = 'CALLED';
                $nextTicket->session_id = $request->session_id;

                $rule = GraceRule::first();
                $graceMinutes = $rule ? $rule->grace_duration_minutes : 10;
                $nextTicket->grace_expires_at = now()->addMinutes($graceMinutes);
                $nextTicket->save();

                QueueEvent::create([
                    'ticket_id' => $nextTicket->ticket_id,
                    'from_state' => $oldState,
                    'to_state' => 'CALLED',
                    'actor_id' => $request->cashier_id,
                    'timestamp' => now(),
                ]);

                return $nextTicket;
            });

            if (!$result) {
                return response()->json(['message' => 'Queue is empty'], 404);
            }

            return response()->json([
                'message' => 'Ticket called successfully',
                'ticket' => $result,
            ], 200);

        } catch (\Exception $e) {
            \Log::error('callNextTicket failed: ' . $e->getMessage());
            return response()->json(['message' => 'Error calling ticket', 'error' => $e->getMessage()], 500);
        }
    }

    public function verifyQr(Request $request)
    {
        $request->validate([
            'qr_payload' => 'required|string',
            'ticket_id' => 'required|string',
            'session_id' => 'required|integer',
        ]);

        try {
            $ticket = Ticket::findOrFail($request->ticket_id);

            if ($ticket->state !== 'CALLED') {
                return response()->json(['message' => 'Ticket is not in CALLED state'], 400);
            }

            if ($ticket->session_id !== $request->session_id) {
                return response()->json(['message' => 'Ticket was called at a different window'], 403);
            }

            $qrService = new QrSecurityService();
            $payload = $qrService->verifyQrPayload($request->qr_payload, $ticket);

            if ($payload === null && $request->qr_payload !== $ticket->qr_encryption_key) {
                return response()->json(['message' => 'Invalid or tampered QR code'], 403);
            }

            return response()->json([
                'message' => 'QR verified. Proceed with transaction.',
                'ticket' => $ticket,
            ]);
        } catch (\Exception $e) {
            \Log::error('verifyQr failed: ' . $e->getMessage());
            return response()->json(['message' => 'Verification failed', 'error' => $e->getMessage()], 500);
        }
    }

    public function completeTicket(Request $request, $ticketId)
    {
        $request->validate(['cashier_id' => 'required|integer']);

        try {
            $ticket = Ticket::findOrFail($ticketId);

            if ($ticket->state !== 'CALLED') {
                return response()->json(['message' => 'Only CALLED tickets can be completed'], 400);
            }

            DB::transaction(function () use ($ticket, $request) {
                $oldState = $ticket->state;
                $ticket->state = 'SERVED';
                $ticket->grace_expires_at = null;
                $ticket->save();

                QueueEvent::create([
                    'ticket_id' => $ticket->ticket_id,
                    'from_state' => $oldState,
                    'to_state' => 'SERVED',
                    'actor_id' => $request->cashier_id,
                    'timestamp' => now(),
                ]);
            });

            return response()->json(['message' => 'Transaction completed', 'ticket' => $ticket]);
        } catch (\Exception $e) {
            \Log::error('completeTicket failed: ' . $e->getMessage());
            return response()->json(['message' => 'Error completing ticket', 'error' => $e->getMessage()], 500);
        }
    }

    public function cancelTicket(Request $request, $ticketId)
    {
        $request->validate([
            'cancel_reason' => 'nullable|string|max:255',
        ]);

        try {
            $ticket = Ticket::findOrFail($ticketId);

            if (in_array($ticket->state, ['SERVED', 'CANCELLED'])) {
                return response()->json(['message' => 'Ticket is already finalized'], 400);
            }

            DB::transaction(function () use ($ticket, $request) {
                $oldState = $ticket->state;
                $ticket->state = 'CANCELLED';
                $ticket->grace_expires_at = null;
                $ticket->save();

                QueueEvent::create([
                    'ticket_id' => $ticket->ticket_id,
                    'from_state' => $oldState,
                    'to_state' => 'CANCELLED',
                    'actor_id' => $request->cashier_id ?? null,
                    'timestamp' => now(),
                    'reason' => $request->cancel_reason ?: 'No reason provided',
                ]);
            });

            return response()->json(['message' => 'Ticket cancelled', 'ticket' => $ticket]);
        } catch (\Exception $e) {
            \Log::error('cancelTicket failed: ' . $e->getMessage());
            return response()->json(['message' => 'Error cancelling ticket', 'error' => $e->getMessage()], 500);
        }
    }

    public function getQueueStatus(Request $request)
    {
        $sessionId = $request->query('session_id');

        // Only return fields the frontend actually uses
        $nowServingQuery = Ticket::select(
                'ticket_id', 'sequence_no', 'state', 'priority_level',
                'student_id', 'guest_name', 'session_id', 'grace_expires_at', 'service_type_id'
            )
            ->where('state', 'CALLED');

        if ($sessionId) {
            $nowServingQuery->where('session_id', $sessionId);
        }
        $nowServing = $nowServingQuery->orderBy('sequence_no', 'ASC')->get();

        $waiting = Ticket::select(
                'ticket_id', 'sequence_no', 'state', 'priority_level',
                'student_id', 'guest_name', 'service_type_id'
            )
            ->where('state', 'WAITING')
            ->orderByRaw("CASE WHEN priority_level = 'PWD_SENIOR' THEN 1 ELSE 2 END ASC")
            ->orderBy('sequence_no', 'ASC')
            ->limit(50)
            ->get();

        return response()->json([
            'now_serving' => $nowServing,
            'waiting' => $waiting,
        ]);
    }

        public function getDashboardCounts()
    {
        $counts = Ticket::selectRaw("
                COUNT(*) FILTER (WHERE state = 'CALLED') AS now_serving,
                COUNT(*) FILTER (WHERE state = 'WAITING') AS waiting,
                COUNT(*) FILTER (WHERE state = 'WAITING' AND priority_level = 'PWD_SENIOR') AS priority
            ")
            ->first();

        return response()->json([
            'now_serving' => (int) ($counts->now_serving ?? 0),
            'waiting' => (int) ($counts->waiting ?? 0),
            'priority' => (int) ($counts->priority ?? 0),
        ]);
    }

    public function getStudentHistory($studentId)
    {
        try {
            $tickets = Ticket::where('student_id', $studentId)
                ->orderBy('created_at', 'DESC')
                ->get();

            $history = $tickets->map(function ($t) {
                $served = QueueEvent::where('ticket_id', $t->ticket_id)
                    ->where('to_state', 'SERVED')
                    ->first();

                $cancelled = QueueEvent::where('ticket_id', $t->ticket_id)
                    ->where('to_state', 'CANCELLED')
                    ->latest('timestamp')
                    ->first();

                return [
                    'ticket_id' => $t->ticket_id,
                    'sequence_no' => $t->sequence_no,
                    'state' => $t->state,
                    'service_type_id' => $t->service_type_id,
                    'created_at' => $t->created_at,
                    'served_at' => $served ? $served->timestamp : null,
                    'cancelled_at' => $cancelled ? $cancelled->timestamp : null,
                    'cancel_reason' => $cancelled && isset($cancelled->reason) ? $cancelled->reason : null,
                ];
            });

            return response()->json(['history' => $history]);
        } catch (\Exception $e) {
            return response()->json(['message' => 'Error fetching history', 'error' => $e->getMessage()], 500);
        }
    }

    public function getGraceRule()
    {
        $rule = GraceRule::first();
        if (!$rule) {
            $rule = GraceRule::create([
                'grace_duration_minutes' => 10,
                'bump_back_positions' => 5,
            ]);
        }

        return response()->json([
            'grace_duration_minutes' => $rule->grace_duration_minutes,
            'bump_back_positions' => $rule->bump_back_positions,
        ]);
    }

    public function updateGraceRule(Request $request)
    {
        $request->validate([
            'grace_duration_minutes' => 'required|integer|min:1|max:60',
            'bump_back_positions' => 'required|integer|min:1|max:20',
        ]);

        try {
            $rule = GraceRule::first();
            if (!$rule) {
                $rule = GraceRule::create([
                    'grace_duration_minutes' => $request->grace_duration_minutes,
                    'bump_back_positions' => $request->bump_back_positions,
                ]);
            } else {
                $rule->grace_duration_minutes = $request->grace_duration_minutes;
                $rule->bump_back_positions = $request->bump_back_positions;
                $rule->save();
            }

            return response()->json([
                'message' => 'Queue policy updated',
                'grace_duration_minutes' => $rule->grace_duration_minutes,
                'bump_back_positions' => $rule->bump_back_positions,
            ]);
        } catch (\Exception $e) {
            \Log::error('updateGraceRule failed: ' . $e->getMessage());
            return response()->json(['message' => 'Error updating policy', 'error' => $e->getMessage()], 500);
        }
    }
}