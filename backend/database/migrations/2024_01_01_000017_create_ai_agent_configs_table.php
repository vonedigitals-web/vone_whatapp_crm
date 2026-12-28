<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_agent_configs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete()->unique();
            $table->boolean('is_enabled')->default(false);
            $table->text('system_prompt')->nullable();
            $table->string('model', 50)->default('llama-3.3-70b-versatile');
            $table->decimal('temperature', 3, 2)->default(0.7);
            $table->integer('max_tokens')->default(500);
            $table->decimal('confidence_threshold', 3, 2)->default(0.8);
            $table->integer('context_window')->default(10);
            $table->text('knowledge_base')->nullable();
            $table->string('language_override', 10)->nullable();
            $table->text('handoff_message')->default('Let me connect you with a human agent.');
            $table->json('auto_handoff_keywords')->nullable();
            $table->decimal('monthly_cost', 10, 2)->default(0);
            $table->integer('messages_used')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_agent_configs');
    }
};
