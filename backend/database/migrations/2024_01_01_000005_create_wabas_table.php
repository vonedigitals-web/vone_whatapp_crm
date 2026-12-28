<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wabas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->string('waba_id', 50);
            $table->string('business_name');
            $table->enum('status', ['pending', 'active', 'suspended', 'disabled'])->default('pending');
            $table->enum('verification_status', ['unverified', 'pending', 'verified'])->default('unverified');
            $table->string('display_name')->nullable();
            $table->enum('green_tick_status', ['none', 'requested', 'approved', 'rejected'])->default('none');
            $table->enum('quality_rating', ['green', 'yellow', 'red'])->default('green');
            $table->enum('tier', ['unverified', 'TIER_100', 'TIER_1K', 'TIER_10K', 'TIER_100K', 'TIER_UNLIMITED'])->default('unverified');
            $table->text('token_encrypted')->nullable();
            $table->timestamp('token_expires_at')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'waba_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wabas');
    }
};
