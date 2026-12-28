<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('flow_executions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('flow_id')->constrained('flows')->cascadeOnDelete();
            $table->foreignId('conversation_id')->constrained('conversations')->cascadeOnDelete();
            $table->foreignId('contact_id')->constrained('contacts')->cascadeOnDelete();
            $table->string('current_node_id', 50)->nullable();
            $table->enum('status', ['active', 'completed', 'failed', 'paused'])->default('active');
            $table->timestamp('started_at')->useCurrent();
            $table->timestamp('completed_at')->nullable();
            $table->json('collected_data')->nullable();
            $table->timestamps();

            $table->index('flow_id');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('flow_executions');
    }
};
