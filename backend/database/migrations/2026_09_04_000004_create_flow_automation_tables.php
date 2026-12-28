<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Ensure flows table has the exact columns needed
        if (!Schema::hasTable('flows')) {
            Schema::create('flows', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('name', 150);
                $table->enum('trigger_type', ['keyword', 'button_click', 'new_contact', 'no_reply_timeout'])->default('keyword');
                $table->string('trigger_value', 255)->nullable();
                $table->boolean('is_active')->default(true);
                $table->json('flow_json')->nullable();
                $table->timestamps();

                $table->index(['tenant_id', 'trigger_type', 'is_active'], 'idx_tenant_trigger');
            });
        } else {
            Schema::table('flows', function (Blueprint $table) {
                if (!Schema::hasColumn('flows', 'trigger_value')) {
                    $table->string('trigger_value', 255)->nullable()->after('trigger_type');
                }
                if (!Schema::hasColumn('flows', 'flow_json')) {
                    $table->json('flow_json')->nullable()->after('is_active');
                }
            });
        }

        // 2. Flow Runs table
        if (!Schema::hasTable('flow_runs')) {
            Schema::create('flow_runs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('flow_id')->constrained('flows')->cascadeOnDelete();
                $table->foreignId('contact_id')->constrained('contacts')->cascadeOnDelete();
                $table->foreignId('conversation_id')->constrained('conversations')->cascadeOnDelete();
                $table->string('current_node_id', 50)->nullable();
                $table->enum('status', ['running', 'completed', 'abandoned'])->default('running');
                $table->json('collected_data')->nullable();
                $table->timestamp('started_at')->useCurrent();
                $table->timestamp('completed_at')->nullable();
                $table->timestamps();

                $table->index(['contact_id', 'status'], 'idx_contact_status');
                $table->index(['flow_id', 'status'], 'idx_flow_status');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('flow_runs');
    }
};
