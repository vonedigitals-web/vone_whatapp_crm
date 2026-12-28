<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('platform_metrics', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->timestamp('recorded_at')->useCurrent();
            $table->decimal('cpu_usage', 5, 2)->nullable();
            $table->decimal('ram_usage', 5, 2)->nullable();
            $table->decimal('disk_usage', 5, 2)->nullable();
            $table->integer('db_connections_active')->nullable();
            $table->integer('db_connections_max')->nullable();
            $table->integer('redis_memory_used_mb')->nullable();
            $table->integer('redis_memory_max_mb')->nullable();
            $table->integer('redis_keys')->nullable();
            $table->integer('queue_depth_inbound')->default(0);
            $table->integer('queue_depth_campaign')->default(0);
            $table->integer('queue_depth_ai')->default(0);
            $table->integer('queue_depth_failed')->default(0);
            $table->integer('meta_api_latency_ms')->nullable();
            $table->integer('openai_api_latency_ms')->nullable();
            $table->decimal('webhook_error_rate', 5, 4)->nullable();
            $table->integer('active_websocket_connections')->nullable();
            $table->integer('total_tenants_active')->nullable();
            $table->bigInteger('total_messages_today')->nullable();

            $table->index('recorded_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_metrics');
    }
};
