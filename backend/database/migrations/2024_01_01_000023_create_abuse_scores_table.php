<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('abuse_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete()->unique();
            $table->integer('total_score')->default(0);
            $table->integer('signup_risk')->default(0);
            $table->integer('usage_anomaly')->default(0);
            $table->integer('behavior_risk')->default(0);
            $table->enum('status', ['clean', 'watch', 'warn', 'block'])->default('clean');
            $table->timestamp('last_calculated_at')->useCurrent();
            $table->timestamp('flagged_at')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('admin_users');
            $table->text('review_notes')->nullable();

            $table->index('status');
            $table->index('total_score');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('abuse_scores');
    }
};
