<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Merchant;
use App\Models\Order;
use App\Models\SurpriseBox;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class Phase4HardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_login_for_protected_portal_routes(): void
    {
        $this->get('/login')->assertStatus(200);
        $this->get('/')->assertRedirect('/login');
        $this->get('/stok')->assertRedirect('/login');
        $this->get('/kemitraan')->assertRedirect('/login');
        $this->get('/analitik')->assertRedirect('/login');
        $this->get('/analitik/export')->assertRedirect('/login');
    }

    public function test_portal_login_allows_merchant_and_admin_but_rejects_buyer(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->post('/login', [
            'email' => 'buyer@sisarasa.id',
            'password' => 'password',
        ])->assertSessionHasErrors('email');
        $this->assertGuest();

        $this->post('/login', [
            'email' => 'mitra@sisarasa.id',
            'password' => 'password',
        ])->assertRedirect('/');
        $this->assertAuthenticated();

        $this->post('/logout')->assertRedirect('/login');
        $this->assertGuest();

        $this->post('/login', [
            'email' => 'admin@sisarasa.id',
            'password' => 'password',
        ])->assertRedirect('/kemitraan');
        $this->assertAuthenticated();
    }

    public function test_buyer_and_merchant_role_scoping_blocks_unauthorized_portal_access(): void
    {
        $this->seed(DatabaseSeeder::class);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $this->actingAs($buyer)->get('/')->assertStatus(403);
        $this->actingAs($buyer)->get('/stok')->assertStatus(403);
        $this->actingAs($buyer)->get('/kemitraan')->assertStatus(403);
        $this->actingAs($buyer)->get('/analitik')->assertStatus(403);

        $primaryMerchantOwner = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $otherMerchantOwner = User::factory()->create(['role' => 'merchant']);
        $otherMerchant = Merchant::create([
            'user_id' => $otherMerchantOwner->id,
            'store_name' => 'Warung Pagi Pare',
            'address' => 'Jl. Sudirman Pare',
            'latitude' => -7.765,
            'longitude' => 112.195,
            'halal_status' => 'self_declare',
            'pickup_start_time' => '18:00:00',
            'pickup_end_time' => '19:00:00',
            'is_active' => true,
        ]);
        $otherBox = SurpriseBox::create([
            'merchant_id' => $otherMerchant->id,
            'title' => 'Paket Gorengan Pare',
            'original_price' => 25000,
            'discount_price' => 10000,
            'stock_available' => 5,
            'is_active' => true,
        ]);
        $otherOrder = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $otherBox->id,
            'qr_token' => 'SSR-FOREIGN-01',
            'payment_status' => 'paid',
            'order_status' => 'paid',
            'total_paid' => 10000,
        ]);

        // Primary merchant accesses own / and /stok, sees only own records, and cannot access admin routes.
        $this->actingAs($primaryMerchantOwner);
        $this->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('merchant.store_name', 'Roti Hangat Brawijaya')
                ->where('stats.merchantsCount', 1)
                ->has('recentOrders', 0));

        $this->get('/stok')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('StockManagement')
                ->has('boxes', 1)
                ->has('merchants', 1));

        $this->get('/kemitraan')->assertStatus(403);
        $this->get('/analitik')->assertStatus(403);
        $this->get('/analitik/export')->assertStatus(403);

        // Cross-merchant mutations must be forbidden.
        $this->patch("/merchants/{$otherMerchant->id}/toggle-active")->assertStatus(403);
        $this->post('/stok', [
            'merchant_id' => $otherMerchant->id,
            'title' => 'Box Bajakan',
            'original_price' => 30000,
            'discount_price' => 12000,
            'stock_available' => 2,
        ])->assertStatus(403);
        $this->patch("/stok/{$otherBox->id}", ['stock_delta' => -1])->assertStatus(403);
        $this->delete("/stok/{$otherBox->id}")->assertStatus(403);
        $this->post('/pickup/verify', ['qr_token' => $otherOrder->qr_token])->assertStatus(403);
    }

    public function test_admin_can_upload_and_replace_halal_certificate_document(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');

        $admin = User::where('email', 'admin@sisarasa.id')->firstOrFail();
        $merchant = Merchant::firstOrFail();

        $this->actingAs($admin);

        $pdf = UploadedFile::fake()->create('sertifikat-mui.pdf', 120, 'application/pdf');
        $this->post("/kemitraan/{$merchant->id}/halal", [
            '_method' => 'patch',
            'halal_status' => 'verified_mui',
            'halal_cert_number' => 'ID35110000999990126',
            'halal_cert_document' => $pdf,
            'is_active' => true,
        ])->assertRedirect();

        $firstUrl = $merchant->fresh()->halal_cert_document_path;
        $this->assertNotNull($firstUrl);
        $this->assertStringStartsWith('/storage/halal-certs/', $firstUrl);
        $this->assertCount(1, Storage::disk('public')->allFiles('halal-certs'));

        $this->get('/kemitraan')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('MerchantVerification')
                ->where('merchants.0.halal_cert_document_url', $firstUrl));

        // Uploading a replacement deletes the superseded file.
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', true);
        $this->assertIsString($pngBytes);
        $png = UploadedFile::fake()->createWithContent('sertifikat-baru.png', $pngBytes);

        $this->post("/kemitraan/{$merchant->id}/halal", [
            '_method' => 'patch',
            'halal_status' => 'verified_mui',
            'halal_cert_number' => 'ID35110000999990126',
            'halal_cert_document' => $png,
            'is_active' => true,
        ])->assertRedirect();

        $secondUrl = $merchant->fresh()->halal_cert_document_path;
        $this->assertNotSame($firstUrl, $secondUrl);
        $this->assertCount(1, Storage::disk('public')->allFiles('halal-certs'));
    }

    public function test_rate_limiting_throttles_auth_checkout_and_webhooks(): void
    {
        $this->seed(DatabaseSeeder::class);
        RateLimiter::clear('auth');
        RateLimiter::clear('checkout');
        RateLimiter::clear('webhooks');

        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'buyer@sisarasa.id',
                'password' => 'wrong-password',
            ])->assertStatus(422);
        }
        $this->postJson('/api/v1/auth/login', [
            'email' => 'buyer@sisarasa.id',
            'password' => 'wrong-password',
        ])->assertStatus(429);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $token = $buyer->createToken('throttle-test')->plainTextToken;

        for ($i = 0; $i < 20; $i++) {
            $this->withToken($token)->postJson('/api/v1/orders', [
                'box_id' => 999999,
            ])->assertStatus(422);
        }
        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => 999999,
        ])->assertStatus(429);

        for ($i = 0; $i < 60; $i++) {
            $this->postJson('/api/v1/webhooks/midtrans', [])->assertStatus(422);
        }
        $this->postJson('/api/v1/webhooks/midtrans', [])->assertStatus(429);
    }
}
