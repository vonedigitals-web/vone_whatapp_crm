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
                // Welcome image URL (ensure it exists)
                if (!Schema::hasColumn('ai_agent_configs', 'welcome_image_url')) {
                    $table->string('welcome_image_url', 500)->nullable();
                }

                // Image URL that the AI can send with every auto-reply (optional)
                if (!Schema::hasColumn('ai_agent_configs', 'auto_reply_image_url')) {
                    $table->string('auto_reply_image_url', 500)->nullable();
                }

                // Whether image should be sent with every AI reply or only on greetings
                if (!Schema::hasColumn('ai_agent_configs', 'auto_reply_image_mode')) {
                    $table->string('auto_reply_image_mode', 30)->default('greeting_only');
                    // Values: 'greeting_only', 'always', 'never'
                }

                // Template ID to use when 24h window is closed (outside window fallback)
                if (!Schema::hasColumn('ai_agent_configs', 'auto_reply_template_id')) {
                    $table->unsignedBigInteger('auto_reply_template_id')->nullable();
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('ai_agent_configs')) {
            Schema::table('ai_agent_configs', function (Blueprint $table) {
                $table->dropColumn(['auto_reply_image_url', 'auto_reply_template_id', 'auto_reply_image_mode']);
            });
        }
    }
};
