<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chatbot_logs', function (Blueprint $table) {
            $table->id('log_id');
            $table->string('student_id', 20)->nullable();
            $table->text('query');
            $table->timestamp('timestamp')->useCurrent();

            $table->foreign('student_id')->references('student_id')->on('students')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chatbot_logs');
    }
};