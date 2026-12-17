<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->index(['state', 'sequence_no'], 'tickets_state_seq_idx');
            $table->index(['state', 'session_id'], 'tickets_state_session_idx');
            $table->index(['state', 'priority_level', 'sequence_no'], 'tickets_state_priority_seq_idx');
            $table->index('student_id', 'tickets_student_idx');
        });

        Schema::table('queue_events', function (Blueprint $table) {
            $table->index(['ticket_id', 'to_state'], 'queue_events_ticket_state_idx');
        });
    }

    public function down(): void
    {
        Schema::table('tickets', function (Blueprint $table) {
            $table->dropIndex('tickets_state_seq_idx');
            $table->dropIndex('tickets_state_session_idx');
            $table->dropIndex('tickets_state_priority_seq_idx');
            $table->dropIndex('tickets_student_idx');
        });

        Schema::table('queue_events', function (Blueprint $table) {
            $table->dropIndex('queue_events_ticket_state_idx');
        });
    }
};