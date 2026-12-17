<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('queue_events', function (Blueprint $table) {
            $table->id('event_id');
            $table->uuid('ticket_id');
            $table->string('from_state', 20)->nullable();
            $table->string('to_state', 20);
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->timestamp('timestamp')->useCurrent();

            $table->foreign('ticket_id')->references('ticket_id')->on('tickets')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('queue_events');
    }
};