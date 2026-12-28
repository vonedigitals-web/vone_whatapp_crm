<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Products Table
        if (!Schema::hasTable('products')) {
            Schema::create('products', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->string('meta_catalog_product_id', 128)->nullable();
                $table->string('name', 200);
                $table->text('description')->nullable();
                $table->decimal('price', 10, 2);
                $table->string('currency', 10)->default('INR');
                $table->string('image_url', 500)->nullable();
                $table->boolean('is_available')->default(true);
                $table->timestamps();

                $table->index(['tenant_id', 'is_available'], 'idx_tenant_products');
            });
        }

        // 2. Orders Table
        if (!Schema::hasTable('orders')) {
            Schema::create('orders', function (Blueprint $table) {
                $table->id();
                $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
                $table->foreignId('contact_id')->constrained('contacts')->cascadeOnDelete();
                $table->foreignId('conversation_id')->nullable()->constrained('conversations')->nullOnDelete();
                $table->enum('status', ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'])->default('pending');
                $table->decimal('total_amount', 10, 2)->default(0.00);
                $table->string('currency', 10)->default('INR');
                $table->timestamps();

                $table->index(['tenant_id', 'status'], 'idx_tenant_orders');
            });
        }

        // 3. Order Items Table
        if (!Schema::hasTable('order_items')) {
            Schema::create('order_items', function (Blueprint $table) {
                $table->id();
                $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
                $table->foreignId('product_id')->nullable()->constrained('products')->nullOnDelete();
                $table->string('product_name', 200)->nullable();
                $table->integer('quantity')->default(1);
                $table->decimal('unit_price', 10, 2)->default(0.00);
                $table->timestamps();

                $table->index('order_id', 'idx_order_items');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('products');
    }
};
