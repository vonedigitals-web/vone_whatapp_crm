<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('waba_id')->constrained('wabas')->cascadeOnDelete();
            $table->string('name', 255);
            $table->string('language', 10)->default('en');
            $table->enum('category', ['marketing', 'utility', 'authentication']);
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->text('rejection_reason')->nullable();
            $table->enum('header_type', ['none', 'text', 'image', 'video', 'document'])->default('none');
            $table->text('header_content')->nullable();
            $table->text('body_text');
            $table->string('footer_text', 255)->nullable();
            $table->json('buttons')->nullable();
            $table->json('variables')->nullable();
            $table->string('meta_template_id', 50)->nullable();
            $table->enum('meta_status', ['PENDING', 'APPROVED', 'REJECTED'])->nullable();
            $table->integer('usage_count')->default(0);
            $table->timestamps();

            $table->index('tenant_id');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('templates');
    }
};
