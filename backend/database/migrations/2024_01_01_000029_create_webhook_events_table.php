<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('webhook_events', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignId('tenant_id')->nullable()->constrained('tenants');
            $table->enum('source', ['meta', 'razorpay', 'stripe', 'n8n', 'custom']);
            $table->string('event_type', 100);
            $table->json('payload');
            $table->boolean('processed')->default(false);
            $table->timestamp('processed_at')->nullable();
            $table->text('error')->nullable();
            $table->timestamps();

            $table->index('tenant_id');
            $table->index(['source', 'event_type']);
            $table->index('processed');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('webhook_events');
    }
};
