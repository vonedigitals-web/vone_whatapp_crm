<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('flows', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->string('name', 255);
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(false);
            $table->enum('trigger_type', ['keyword', 'button_click', 'new_contact', 'no_reply_timeout', 'tag_added']);
            $table->json('trigger_config')->nullable();
            $table->json('flow_data')->nullable();
            $table->integer('node_count')->default(0);
            $table->integer('execution_count')->default(0);
            $table->timestamps();

            $table->index('tenant_id');
            $table->index('trigger_type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('flows');
    }
};
