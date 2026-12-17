<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tickets', function (Blueprint $table) {
            $table->uuid('ticket_id')->primary();
            $table->bigIncrements('sequence_no')->unique();
            $table->enum('channel', ['WEB', 'KIOSK', 'CASHIER']);
            $table->enum('state', ['WAITING', 'CALLED', 'GRACE', 'BUMPED', 'REQUEUED', 'SERVED', 'CANCELLED'])->default('WAITING');
            $table->enum('priority_level', ['NORMAL', 'PWD_SENIOR'])->default('NORMAL');
            $table->timestamp('grace_expires_at')->nullable();
            $table->string('student_id', 20)->nullable();
            $table->unsignedBigInteger('service_type_id');
            $table->unsignedBigInteger('session_id')->nullable();
            $table->string('qr_encryption_key', 255)->nullable();
            $table->timestamps();

            $table->foreign('student_id')->references('student_id')->on('students')->onDelete('set null');
            $table->foreign('service_type_id')->references('service_id')->on('service_types');
            $table->foreign('session_id')->references('session_id')->on('cashier_sessions')->onDelete('set null');

            $table->index('state');
            $table->index('priority_level');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tickets');
    }
};