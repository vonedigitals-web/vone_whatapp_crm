<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('analytics_daily', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->date('date');
            $table->integer('messages_sent')->default(0);
            $table->integer('messages_delivered')->default(0);
            $table->integer('messages_read')->default(0);
            $table->integer('messages_failed')->default(0);
            $table->integer('messages_inbound')->default(0);
            $table->integer('new_contacts')->default(0);
            $table->integer('conversations_opened')->default(0);
            $table->integer('conversations_resolved')->default(0);
            $table->integer('avg_first_reply_seconds')->nullable();
            $table->integer('avg_resolution_seconds')->nullable();
            $table->integer('campaign_count')->default(0);
            $table->decimal('cost_total', 10, 4)->default(0);
            $table->integer('ai_messages')->default(0);
            $table->integer('ai_handoffs')->default(0);
            $table->integer('templates_used')->default(0);
            $table->integer('contacts_added')->default(0);
            $table->timestamps();

            $table->unique(['tenant_id', 'date']);
            $table->index('tenant_id');
            $table->index('date');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('analytics_daily');
    }
};
