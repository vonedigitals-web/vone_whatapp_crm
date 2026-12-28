<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('ai_agent_configs')) {
            Schema::table('ai_agent_configs', function (Blueprint $table) {
                if (!Schema::hasColumn('ai_agent_configs', 'business_context')) {
                    $table->text('business_context')->nullable()->after('system_prompt');
                }
                if (!Schema::hasColumn('ai_agent_configs', 'ai_provider')) {
                    $table->string('ai_provider', 50)->default('claude')->after('business_context');
                }
                if (!Schema::hasColumn('ai_agent_configs', 'max_context_messages')) {
                    $table->integer('max_context_messages')->default(8)->after('model');
                }
            });
        }
    }

    public function down(): void
    {
        //
    }
};
