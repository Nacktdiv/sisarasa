<?php

namespace Database\Seeders;

use App\Models\Merchant;
use App\Models\SurpriseBox;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::firstOrCreate(
            ['email' => 'admin@sisarasa.id'],
            [
                'name' => 'Admin SisaRasa',
                'phone' => '081100000001',
                'password' => Hash::make('password'),
                'role' => 'admin',
            ],
        );

        $merchantOwner = User::firstOrCreate(
            ['email' => 'mitra@sisarasa.id'],
            [
                'name' => 'Kasir Roti Hangat Brawijaya',
                'phone' => '081234567890',
                'password' => Hash::make('password'),
                'role' => 'merchant',
            ],
        );

        $merchant = Merchant::firstOrCreate(
            ['user_id' => $merchantOwner->id, 'store_name' => 'Roti Hangat Brawijaya'],
            [
                'address' => 'Jl. Brawijaya No. 42, Kota Kediri',
                'latitude' => -7.81689500,
                'longitude' => 112.01140200,
                'halal_status' => 'verified_mui',
                'halal_cert_number' => 'ID35110000123450126',
                'whatsapp_number' => '6281234567890',
                'pickup_start_time' => '20:00:00',
                'pickup_end_time' => '21:30:00',
                'reputation_score' => 0.00,
                'rating_count' => 0,
                'is_active' => true,
            ],
        );

        SurpriseBox::firstOrCreate(
            ['merchant_id' => $merchant->id, 'title' => 'Surprise Box Bakery Malam'],
            [
                'description' => 'Paket campuran 4-5 roti manis & pastry segar produksi hari ini.',
                'edibility_status' => 'edible',
                'quality_score' => 92,
                'ai_price_min' => 13500,
                'ai_price_max' => 22500,
                'ai_analysis_json' => [
                    'status' => 'evaluated',
                    'source' => 'seed',
                    'quality_score' => 92,
                    'edibility_status' => 'edible',
                    'suggested_price_min' => 13500,
                    'suggested_price_max' => 22500,
                    'summary' => 'Tekstur roti & pastry masih segar layak konsumsi dengan sisa waktu edar malam ini.',
                ],
                'original_price' => 45000,
                'discount_price' => 18000,
                'stock_available' => 4,
                'packed_at' => now(),
                'best_before' => now()->addHours(12),
                'is_active' => true,
            ],
        );

        User::firstOrCreate(
            ['email' => 'buyer@sisarasa.id'],
            [
                'name' => 'Food Hero Kediri',
                'phone' => '085612345678',
                'password' => Hash::make('password'),
                'role' => 'buyer',
                'points_balance' => 150,
                'total_co2_saved' => 2.50,
                'total_money_saved' => 54000,
            ],
        );

        User::firstOrCreate(
            ['email' => 'driver@sisarasa.id'],
            [
                'name' => 'Kurir SisaRasa Kediri',
                'phone' => '085799887766',
                'password' => Hash::make('password'),
                'role' => 'driver',
            ],
        );
    }
}
