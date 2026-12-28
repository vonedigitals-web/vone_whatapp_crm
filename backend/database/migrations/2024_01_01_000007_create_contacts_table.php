<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->string('phone', 20);
            $table->string('name')->nullable();
            $table->string('email')->nullable();
            $table->string('avatar_url')->nullable();
            $table->json('tags')->nullable();
            $table->json('custom_fields')->nullable();
            $table->enum('source', ['whatsapp', 'csv', 'api', 'manual', 'webhook'])->default('whatsapp');
            $table->enum('opt_in_status', ['opted_in', 'opted_out', 'pending'])->default('opted_in');
            $table->timestamp('opt_in_date')->nullable();
            $table->timestamp('opt_out_date')->nullable();
            $table->timestamp('last_message_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['tenant_id', 'phone']);
            $table->index('tenant_id');
            $table->index('last_message_at');
            $table->fullText(['name', 'email']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contacts');
    }
};
