<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Add team fields to users
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'role')) {
                $table->enum('role', ['admin', 'manager', 'agent'])->default('agent')->after('password');
            }
            if (!Schema::hasColumn('users', 'is_online')) {
                $table->boolean('is_online')->default(false)->after('role');
            }
            if (!Schema::hasColumn('users', 'working_hours')) {
                $table->json('working_hours')->nullable()->after('is_online');
            }
        });

        // 2. Assignment Rules table
        if (!Schema::hasTable('assignment_rules')) {
            Schema::create('assignment_rules', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete()->unique();
                $table->enum('strategy', ['round_robin', 'load_balance', 'manual'])->default('manual');
                $table->boolean('is_active')->default(false);
                $table->foreignId('last_assigned_agent_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('assignment_rules');
    }
};
