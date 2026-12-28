<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Contacts Table
        if (!Schema::hasTable('contacts')) {
            Schema::create('contacts', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('name', 150)->nullable();
                $table->string('phone', 20); // E.164 format, e.g. +919876543210
                $table->string('email', 150)->nullable();
                $table->string('source', 50)->nullable()->default('manual');
                $table->string('avatar_url', 500)->nullable();
                $table->boolean('is_opted_out')->default(false);
                $table->timestamp('opted_out_at')->nullable();
                $table->timestamp('last_contacted_at')->nullable();
                $table->softDeletes();
                $table->timestamps();

                $table->unique(['tenant_id', 'phone'], 'uniq_tenant_phone');
                $table->index('tenant_id', 'idx_contacts_tenant');
                $table->index('name', 'idx_contacts_name');
            });
        } else {
            Schema::table('contacts', function (Blueprint $table) {
                if (!Schema::hasColumn('contacts', 'is_opted_out')) {
                    $table->boolean('is_opted_out')->default(false)->after('avatar_url');
                }
                if (!Schema::hasColumn('contacts', 'opted_out_at')) {
                    $table->timestamp('opted_out_at')->nullable()->after('is_opted_out');
                }
                if (!Schema::hasColumn('contacts', 'last_contacted_at')) {
                    $table->timestamp('last_contacted_at')->nullable()->after('opted_out_at');
                }
                if (!Schema::hasColumn('contacts', 'deleted_at')) {
                    $table->softDeletes()->after('last_contacted_at');
                }
            });
        }

        // 2. Custom Field Definitions
        if (!Schema::hasTable('contact_custom_fields')) {
            Schema::create('contact_custom_fields', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('field_key', 50);
                $table->string('field_label', 100);
                $table->enum('field_type', ['text', 'number', 'date', 'dropdown'])->default('text');
                $table->json('dropdown_options')->nullable();
                $table->timestamps();

                $table->unique(['tenant_id', 'field_key'], 'uniq_tenant_field');
            });
        }

        // 3. Custom Field Values
        if (!Schema::hasTable('contact_custom_field_values')) {
            Schema::create('contact_custom_field_values', function (Blueprint $table) {
                $table->id();
                $table->foreignId('contact_id')->constrained('contacts')->cascadeOnDelete();
                $table->foreignId('field_id')->constrained('contact_custom_fields')->cascadeOnDelete();
                $table->text('value')->nullable();
                $table->timestamps();

                $table->unique(['contact_id', 'field_id'], 'uniq_contact_field');
            });
        }

        // 4. Tags Table
        if (!Schema::hasTable('tags')) {
            Schema::create('tags', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('name', 50);
                $table->string('color', 20)->default('blue');
                $table->timestamps();

                $table->unique(['tenant_id', 'name'], 'uniq_tenant_tag');
            });
        }

        // 5. Contact Tags Pivot Table
        if (!Schema::hasTable('contact_tags')) {
            Schema::create('contact_tags', function (Blueprint $table) {
                $table->foreignId('contact_id')->constrained('contacts')->cascadeOnDelete();
                $table->foreignId('tag_id')->constrained('tags')->cascadeOnDelete();
                $table->primary(['contact_id', 'tag_id']);
            });
        }

        // 6. Segments Table
        if (!Schema::hasTable('segments')) {
            Schema::create('segments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('name', 100);
                $table->json('rules'); // e.g. [{"field":"tag","op":"has","value":"VIP"}]
                $table->unsignedInteger('contact_count')->default(0);
                $table->timestamps();
            });
        }

        // 7. Contact Import Logs Table
        if (!Schema::hasTable('contact_import_logs')) {
            Schema::create('contact_import_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('file_name', 255)->nullable();
                $table->unsignedInteger('total_rows')->default(0);
                $table->unsignedInteger('imported_count')->default(0);
                $table->unsignedInteger('skipped_count')->default(0);
                $table->json('error_log')->nullable();
                $table->unsignedBigInteger('imported_by')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('contact_import_logs');
        Schema::dropIfExists('segments');
        Schema::dropIfExists('contact_tags');
        Schema::dropIfExists('tags');
        Schema::dropIfExists('contact_custom_field_values');
        Schema::dropIfExists('contact_custom_fields');
        Schema::dropIfExists('contacts');
    }
};
