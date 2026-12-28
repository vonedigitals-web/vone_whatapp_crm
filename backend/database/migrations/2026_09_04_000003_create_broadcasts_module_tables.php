<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('broadcasts')) {
            Schema::create('broadcasts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('name', 150);
                $table->foreignId('template_id')->constrained('templates');
                $table->foreignId('segment_id')->nullable()->constrained('segments')->nullOnDelete();
                $table->enum('status', ['draft', 'scheduled', 'sending', 'completed', 'failed', 'paused'])->default('draft');
                $table->timestamp('scheduled_at')->nullable();
                $table->timestamp('started_at')->nullable();
                $table->timestamp('completed_at')->nullable();
                $table->unsignedInteger('total_recipients')->default(0);
                $table->unsignedInteger('sent_count')->default(0);
                $table->unsignedInteger('delivered_count')->default(0);
                $table->unsignedInteger('read_count')->default(0);
                $table->unsignedInteger('failed_count')->default(0);
                $table->decimal('cost', 10, 4)->default(0.0000);
                $table->timestamps();

                $table->index(['tenant_id', 'status'], 'idx_broadcasts_tenant_status');
            });
        }

        if (!Schema::hasTable('broadcast_recipients')) {
            Schema::create('broadcast_recipients', function (Blueprint $table) {
                $table->id();
                $table->foreignId('broadcast_id')->constrained('broadcasts')->cascadeOnDelete();
                $table->foreignId('contact_id')->constrained('contacts')->cascadeOnDelete();
                $table->unsignedBigInteger('message_id')->nullable(); // links to messages table once sent
                $table->enum('status', ['pending', 'sent', 'delivered', 'read', 'failed'])->default('pending');
                $table->string('failure_reason', 255)->nullable();
                $table->timestamp('sent_at')->nullable();
                $table->timestamps();

                $table->index(['broadcast_id', 'status'], 'idx_broadcast_status');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('broadcast_recipients');
        Schema::dropIfExists('broadcasts');
    }
};
