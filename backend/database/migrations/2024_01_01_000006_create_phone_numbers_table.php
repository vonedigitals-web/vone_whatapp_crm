<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('phone_numbers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('waba_id')->constrained('wabas')->cascadeOnDelete();
            $table->string('phone_number_id', 50);
            $table->string('display_phone_number', 20);
            $table->string('verified_name')->nullable();
            $table->enum('status', ['pending', 'verified', 'flagged', 'disabled'])->default('pending');
            $table->string('webhook_url', 500)->nullable();
            $table->string('webhook_verify_token')->nullable();
            $table->enum('quality_rating', ['green', 'yellow', 'red'])->default('green');
            $table->boolean('is_primary')->default(false);
            $table->timestamps();

            $table->unique(['tenant_id', 'phone_number_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('phone_numbers');
    }
};
