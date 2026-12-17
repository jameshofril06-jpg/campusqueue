<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cashier_sessions', function (Blueprint $table) {
            $table->id('session_id');
            $table->integer('window_no')->check('window_no IN (1, 2)');
            $table->string('scanner_id', 50);
            $table->unsignedBigInteger('cashier_id')->nullable();
            $table->boolean('is_offline_mode')->default(false);
            $table->timestamp('login_time')->useCurrent();
            $table->timestamp('logout_time')->nullable();
            $table->timestamps();

            $table->foreign('cashier_id')->references('id')->on('users')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cashier_sessions');
    }
};