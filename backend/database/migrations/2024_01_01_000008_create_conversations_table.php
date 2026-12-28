<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conversations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('contact_id')->constrained('contacts')->cascadeOnDelete();
            $table->foreignId('phone_number_id')->constrained('phone_numbers');
            $table->foreignId('assigned_agent_id')->nullable()->constrained('users')->nullOnDelete();
            $table->enum('status', ['open', 'pending', 'resolved', 'needs_human'])->default('open');
            $table->enum('chat_mode', ['bot', 'human'])->default('bot');
            $table->timestamp('customer_service_window')->nullable();
            $table->timestamp('last_message_at')->nullable();
            $table->string('last_message_preview', 255)->nullable();
            $table->integer('unread_count')->default(0);
            $table->json('labels')->nullable();
            $table->unsignedBigInteger('flow_id')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'status']);
            $table->index('assigned_agent_id');
            $table->index('last_message_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('conversations');
    }
};
