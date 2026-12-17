<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('grace_rules', function (Blueprint $table) {
            $table->id('rule_id');
            $table->integer('grace_duration_minutes')->default(10);
            $table->integer('bump_back_positions')->default(5);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('grace_rules');
    }
};