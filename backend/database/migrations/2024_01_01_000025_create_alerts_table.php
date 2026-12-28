<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('alerts', function (Blueprint $table) {
            $table->id();
            $table->enum('severity', ['info', 'warning', 'critical']);
            $table->enum('category', ['system', 'billing', 'abuse', 'meta', 'tenant']);
            $table->string('title', 255);
            $table->text('message');
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->boolean('is_read')->default(false);
            $table->boolean('is_resolved')->default(false);
            $table->foreignId('resolved_by')->nullable()->constrained('admin_users');
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['is_read', 'created_at']);
            $table->index('severity');
            $table->index('tenant_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('alerts');
    }
};
