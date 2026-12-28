<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('wabas', function (Blueprint $table) {
            $table->decimal('credit_balance', 10, 2)->default(0.00)->after('tier');
            $table->string('currency', 10)->default('INR')->after('credit_balance');
            $table->string('payment_method_status', 50)->default('unattached')->after('currency');
            $table->string('payment_account_id', 100)->nullable()->after('payment_method_status');
            $table->integer('messaging_limit')->default(1000)->after('payment_account_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('wabas', function (Blueprint $table) {
            $table->dropColumn([
                'credit_balance',
                'currency',
                'payment_method_status',
                'payment_account_id',
                'messaging_limit',
            ]);
        });
    }
};
