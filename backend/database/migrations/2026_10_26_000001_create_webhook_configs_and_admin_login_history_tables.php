<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('webhook_configs')) {
            Schema::create('webhook_configs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('url');
                $table->json('events')->nullable();
                $table->boolean('is_active')->default(true);
                $table->string('secret', 255)->nullable();
                $table->timestamps();
                $table->unique('tenant_id');
            });
        }

        if (!Schema::hasTable('admin_login_history')) {
            Schema::create('admin_login_history', function (Blueprint $table) {
                $table->id();
                $table->foreignId('admin_id')->nullable()->constrained('admin_users')->nullOnDelete();
                $table->string('status', 50)->default('success');
                $table->string('ip_address', 45)->nullable();
                $table->text('user_agent')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_login_history');
        Schema::dropIfExists('webhook_configs');
    }
};
