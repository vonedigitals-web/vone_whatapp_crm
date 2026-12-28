<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('daily_analytics_snapshot')) {
            Schema::create('daily_analytics_snapshot', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->date('snapshot_date');
                $table->integer('messages_sent')->default(0);
                $table->integer('messages_delivered')->default(0);
                $table->integer('messages_read')->default(0);
                $table->integer('messages_failed')->default(0);
                $table->integer('avg_first_response_seconds')->nullable();
                $table->integer('new_conversations')->default(0);
                $table->timestamps();

                $table->unique(['tenant_id', 'snapshot_date'], 'uniq_tenant_date');
                $table->index(['tenant_id', 'snapshot_date'], 'idx_analytics_date');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('daily_analytics_snapshot');
    }
};
