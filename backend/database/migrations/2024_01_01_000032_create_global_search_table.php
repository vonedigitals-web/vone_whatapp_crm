<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('global_search', function (Blueprint $table) {
            $table->id();
            $table->string('searchable_type', 50);
            $table->integer('searchable_id');
            $table->integer('tenant_id')->nullable();
            $table->string('title', 255);
            $table->string('subtitle', 255)->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index('searchable_type');
            $table->index('tenant_id');
            $table->fullText(['title', 'subtitle']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('global_search');
    }
};
