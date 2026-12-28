<?php

namespace Database\Seeders;

use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DemoUserSeeder extends Seeder
{
    public function run(): void
    {
        $tenant = Tenant::updateOrCreate(
            ['slug' => 'demo'],
            [
                'name'           => 'Demo Business',
                'uuid'           => (string) Str::uuid(),
                'business_name'  => 'Demo Business Pvt Ltd',
                'email'          => 'demo@business.com',
                'password_hash'  => Hash::make('password'),
                'phone'          => '+918000000000',
                'status'         => 'active',
                'timezone'       => 'Asia/Kolkata',
            ]
        );

        $user = User::updateOrCreate(
            ['tenant_id' => $tenant->id, 'email' => 'demo@user.com'],
            [
                'name'          => 'Demo User',
                'password_hash' => Hash::make('password'),
                'role'          => 'admin',
                'is_active'     => true,
                'is_online'     => false,
            ]
        );

        $plan = Plan::where('slug', 'basic')->first();
        if ($plan) {
            Subscription::updateOrCreate(
                ['tenant_id' => $tenant->id],
                [
                    'plan_id'   => $plan->id,
                    'status'    => 'active',
                    'starts_at' => now(),
                ]
            );
        }

        $this->command->info("Demo user created: {$user->email} / password");
    }
}