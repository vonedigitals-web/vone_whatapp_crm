<?php

namespace Database\Seeders;

use App\Models\Admin;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        Admin::updateOrCreate(
            ['email' => 'owner@yourdomain.com'],
            [
                'name' => 'Platform Owner',
                'email' => 'owner@yourdomain.com',
                'password' => Hash::make('password'),
                'role' => 'owner',
                'is_active' => true,
            ]
        );
    }
}
