<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Merchant;
use App\Models\SurpriseBox;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ApiPhase1Test extends TestCase
{
    use RefreshDatabase;

    public function test_buyer_can_register_and_fetch_profile_with_numeric_metrics(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Pembeli Kediri',
            'email' => 'pembeli.baru@sisarasa.id',
            'phone' => '081299887766',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.user.role', 'buyer')
            ->assertJsonPath('data.user.email', 'pembeli.baru@sisarasa.id');

        $token = (string) $response->json('data.token');
        $this->assertNotSame('', $token);

        $meResponse = $this->withToken($token)->getJson('/api/v1/user');
        $meResponse->assertStatus(200)
            ->assertJsonPath('data.email', 'pembeli.baru@sisarasa.id');

        $this->assertIsInt($meResponse->json('data.points_balance'));
        $this->assertIsNumeric($meResponse->json('data.total_co2_saved'));
        $this->assertIsNumeric($meResponse->json('data.total_money_saved'));
    }

    public function test_login_and_logout_manage_sanctum_tokens_safely(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'buyer@sisarasa.id',
            'password' => 'salah-password',
        ])->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $loginResponse = $this->postJson('/api/v1/auth/login', [
            'email' => 'buyer@sisarasa.id',
            'password' => 'password',
        ]);

        $loginResponse->assertStatus(200)
            ->assertJsonPath('data.user.email', 'buyer@sisarasa.id');

        $token = (string) $loginResponse->json('data.token');

        $this->withToken($token)
            ->postJson('/api/v1/auth/logout')
            ->assertStatus(200);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $this->assertSame(0, $buyer->tokens()->count());
    }

    public function test_nearby_boxes_filters_by_halal_status_and_search_query(): void
    {
        $this->seed(DatabaseSeeder::class);

        $merchantOwner = User::where('role', 'merchant')->firstOrFail();
        $secondMerchant = Merchant::create([
            'user_id' => $merchantOwner->id,
            'store_name' => 'Kopi & Pastry Dhoho',
            'address' => 'Jl. Dhoho No. 10, Kota Kediri',
            'latitude' => -7.81800000,
            'longitude' => 112.01200000,
            'halal_status' => 'self_declare',
            'pickup_start_time' => '20:30:00',
            'pickup_end_time' => '22:00:00',
            'reputation_score' => 4.80,
            'is_active' => true,
        ]);

        SurpriseBox::create([
            'merchant_id' => $secondMerchant->id,
            'title' => 'Mix Croissant Box',
            'description' => 'Aneka croissant malam',
            'original_price' => 50000,
            'discount_price' => 15000,
            'stock_available' => 2,
            'is_active' => true,
        ]);

        $this->getJson('/api/v1/boxes/nearby?lat=-7.817&lng=112.011&radius=3&halal_status=self_declare')
            ->assertStatus(200)
            ->assertJsonPath('meta.count', 1)
            ->assertJsonPath('data.0.merchant.store_name', 'Kopi & Pastry Dhoho');

        $this->getJson('/api/v1/boxes/nearby?lat=-7.817&lng=112.011&radius=3&q=croissant')
            ->assertStatus(200)
            ->assertJsonPath('meta.count', 1)
            ->assertJsonPath('data.0.title', 'Mix Croissant Box');
    }

    public function test_merchant_detail_and_bookmark_toggle_work(): void
    {
        $this->seed(DatabaseSeeder::class);
        $merchant = Merchant::firstOrFail();

        $this->postJson("/api/v1/merchants/{$merchant->id}/bookmark")
            ->assertStatus(401);

        $token = $this->postJson('/api/v1/auth/login', [
            'email' => 'buyer@sisarasa.id',
            'password' => 'password',
        ])->json('data.token');

        $this->withToken($token)
            ->getJson("/api/v1/merchants/{$merchant->id}?lat=-7.817&lng=112.011")
            ->assertStatus(200)
            ->assertJsonPath('data.merchant.store_name', 'Roti Hangat Brawijaya')
            ->assertJsonPath('data.merchant.is_bookmarked', false)
            ->assertJsonCount(1, 'data.boxes');

        $this->withToken($token)
            ->postJson("/api/v1/merchants/{$merchant->id}/bookmark")
            ->assertStatus(200)
            ->assertJsonPath('data.is_bookmarked', true);

        $this->withToken($token)
            ->getJson("/api/v1/merchants/{$merchant->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.merchant.is_bookmarked', true);

        $this->withToken($token)
            ->postJson("/api/v1/merchants/{$merchant->id}/bookmark")
            ->assertStatus(200)
            ->assertJsonPath('data.is_bookmarked', false);

        $merchant->update(['is_active' => false]);
        $this->getJson("/api/v1/merchants/{$merchant->id}")
            ->assertStatus(404);
    }

    public function test_authenticated_user_can_update_profile_avatar_icon_and_password(): void
    {
        $this->seed(DatabaseSeeder::class);

        $token = (string) $this->postJson('/api/v1/auth/login', [
            'email' => 'buyer@sisarasa.id',
            'password' => 'password',
        ])->json('data.token');

        $this->withToken($token)
            ->patchJson('/api/v1/user/profile', [
                'name' => 'Food Hero Baru',
                'phone' => '085600001122',
                'avatar_icon' => 'leaf',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.name', 'Food Hero Baru')
            ->assertJsonPath('data.phone', '085600001122')
            ->assertJsonPath('data.avatar_icon', 'leaf');

        $this->withToken($token)
            ->patchJson('/api/v1/user/password', [
                'current_password' => 'wrong-password',
                'password' => 'newpassword123',
                'password_confirmation' => 'newpassword123',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('current_password');

        $this->withToken($token)
            ->patchJson('/api/v1/user/password', [
                'current_password' => 'password',
                'password' => 'newpassword123',
                'password_confirmation' => 'newpassword123',
            ])
            ->assertStatus(200);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'buyer@sisarasa.id',
            'password' => 'newpassword123',
        ])->assertStatus(200);
    }
}
