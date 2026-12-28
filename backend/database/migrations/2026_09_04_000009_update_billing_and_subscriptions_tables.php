<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Subscriptions table adjustments
        Schema::table('subscriptions', function (Blueprint $table) {
            if (!Schema::hasColumn('subscriptions', 'razorpay_subscription_id')) {
                $table->string('razorpay_subscription_id', 128)->nullable()->after('plan_id');
            }
            if (!Schema::hasColumn('subscriptions', 'messages_used_this_period')) {
                $table->integer('messages_used_this_period')->default(0)->after('current_period_end');
            }
        });

        // 2. Invoices table adjustments
        Schema::table('invoices', function (Blueprint $table) {
            if (!Schema::hasColumn('invoices', 'razorpay_payment_id')) {
                $table->string('razorpay_payment_id', 128)->nullable()->after('status');
            }
        });
    }

    public function down(): void
    {
        //
    }
};
