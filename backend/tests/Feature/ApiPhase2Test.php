<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Coupon;
use App\Models\Order;
use App\Models\SurpriseBox;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ApiPhase2Test extends TestCase
{
    use RefreshDatabase;

    public function test_buyer_can_checkout_in_auto_paid_mode_and_view_own_orders(): void
    {
        $this->seed(DatabaseSeeder::class);
        config(['services.midtrans.server_key' => '']);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $otherBuyer = User::factory()->create(['role' => 'buyer']);
        $box = SurpriseBox::firstOrFail();
        $initialStock = $box->stock_available;

        $token = $buyer->createToken('test')->plainTextToken;
        $otherToken = $otherBuyer->createToken('test')->plainTextToken;

        $response = $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.payment.mode', 'auto_paid')
            ->assertJsonPath('data.order.payment_status', 'paid')
            ->assertJsonPath('data.order.order_status', 'paid');

        $orderId = (int) $response->json('data.order.id');
        $qrToken = (string) $response->json('data.order.qr_token');
        $this->assertStringStartsWith('SSR-', $qrToken);
        $this->assertSame($initialStock - 1, $box->fresh()->stock_available);

        $this->withToken($token)->getJson('/api/v1/orders')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.box.merchant.store_name', 'Roti Hangat Brawijaya');

        $this->withToken($token)->getJson("/api/v1/orders/{$orderId}")
            ->assertStatus(200)
            ->assertJsonPath('data.qr_token', $qrToken);

        $this->app->make('auth')->forgetGuards();

        $this->withToken($otherToken)->getJson("/api/v1/orders/{$orderId}")
            ->assertStatus(403);
    }

    public function test_checkout_rejects_out_of_stock_and_invalid_coupons_without_losing_stock(): void
    {
        $this->seed(DatabaseSeeder::class);
        config(['services.midtrans.server_key' => '']);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $token = $buyer->createToken('test')->plainTextToken;
        $box = SurpriseBox::firstOrFail();

        Coupon::create([
            'code' => 'EXPIRED10',
            'discount_type' => 'fixed',
            'discount_value' => 5000,
            'min_purchase' => 0,
            'expires_at' => now()->subDay(),
            'is_active' => true,
        ]);

        Coupon::create([
            'code' => 'HEMAT5K',
            'discount_type' => 'fixed',
            'discount_value' => 5000,
            'min_purchase' => 10000,
            'max_uses' => 1,
            'used_count' => 0,
            'is_active' => true,
        ]);

        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
            'coupon_code' => 'EXPIRED10',
        ])->assertStatus(422)
            ->assertJsonValidationErrors('coupon_code');

        $this->assertSame(4, $box->fresh()->stock_available);

        $ok = $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
            'coupon_code' => 'hemat5k',
        ]);

        $ok->assertStatus(201);
        $this->assertEquals(13000.0, $ok->json('data.order.total_paid'));

        // Coupon max_uses reached on second attempt.
        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
            'coupon_code' => 'HEMAT5K',
        ])->assertStatus(422)
            ->assertJsonValidationErrors('coupon_code');

        $box->update(['stock_available' => 0]);
        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
        ])->assertStatus(422)
            ->assertJsonValidationErrors('box_id');

        $box->update(['stock_available' => 2, 'best_before' => now()->subMinute()]);
        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
        ])->assertStatus(422)
            ->assertJsonValidationErrors('box_id');
    }

    public function test_midtrans_snap_mode_and_idempotent_webhooks_and_expiry_release(): void
    {
        $this->seed(DatabaseSeeder::class);
        $serverKey = 'SB-Mid-server-test-key';
        config([
            'services.midtrans.server_key' => $serverKey,
            'services.midtrans.is_production' => false,
        ]);

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-tok-123',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-tok-123',
            ], 201),
        ]);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $token = $buyer->createToken('test')->plainTextToken;
        $box = SurpriseBox::firstOrFail();
        $coupon = Coupon::create([
            'code' => 'PERSEN20',
            'discount_type' => 'percent',
            'discount_value' => 20,
            'min_purchase' => 10000,
            'is_active' => true,
        ]);

        $createRes = $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
            'coupon_code' => 'PERSEN20',
        ]);

        $createRes->assertStatus(201)
            ->assertJsonPath('data.payment.mode', 'snap')
            ->assertJsonPath('data.payment.snap_token', 'snap-tok-123')
            ->assertJsonPath('data.order.payment_status', 'unpaid');

        $orderId = (int) $createRes->json('data.order.id');
        $qrToken = (string) $createRes->json('data.order.qr_token');
        $this->assertSame(3, $box->fresh()->stock_available);
        $this->assertSame(1, $coupon->fresh()->used_count);

        // Invalid signature rejected.
        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => $qrToken,
            'status_code' => '200',
            'gross_amount' => '14400.00',
            'signature_key' => 'tampered',
            'transaction_status' => 'settlement',
        ])->assertStatus(403);

        // Valid settlement webhook settles idempotently.
        $validSig = hash('sha512', $qrToken.'200'.'14400.00'.$serverKey);
        $payload = [
            'order_id' => $qrToken,
            'status_code' => '200',
            'gross_amount' => '14400.00',
            'signature_key' => $validSig,
            'transaction_status' => 'settlement',
        ];
        $this->postJson('/api/v1/webhooks/midtrans', $payload)->assertStatus(200);
        $this->postJson('/api/v1/webhooks/midtrans', $payload)->assertStatus(200);

        $order = Order::findOrFail($orderId);
        $this->assertSame('paid', $order->payment_status);
        $this->assertSame('paid', $order->order_status);

        // Second order expires via scheduler command and restores stock + coupon usage.
        $secondRes = $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
            'coupon_code' => 'PERSEN20',
        ]);
        $secondRes->assertStatus(201);
        $secondOrder = Order::findOrFail((int) $secondRes->json('data.order.id'));
        $secondOrder->update(['locked_until' => now()->subMinute()]);

        $this->assertSame(2, $box->fresh()->stock_available);
        $this->assertSame(2, $coupon->fresh()->used_count);

        $this->artisan('orders:release-expired')->assertExitCode(0);

        $this->assertSame('expired', $secondOrder->fresh()->payment_status);
        $this->assertSame(3, $box->fresh()->stock_available);
        $this->assertSame(1, $coupon->fresh()->used_count);
    }

    public function test_end_to_end_checkout_to_web_portal_cashier_pickup_credits_rewards(): void
    {
        $this->seed(DatabaseSeeder::class);
        config(['services.midtrans.server_key' => '']);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $initialPoints = $buyer->points_balance;
        $initialCo2 = (float) $buyer->total_co2_saved;
        $box = SurpriseBox::firstOrFail();

        $token = $buyer->createToken('test')->plainTextToken;
        $qrToken = (string) $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
        ])->json('data.order.qr_token');

        $merchantOwner = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $this->actingAs($merchantOwner)
            ->post('/pickup/verify', ['qr_token' => $qrToken])
            ->assertRedirect()
            ->assertSessionHas('success');

        $buyer->refresh();
        $this->assertSame($initialPoints + 25, $buyer->points_balance);
        $this->assertEqualsWithDelta($initialCo2 + 1.25, (float) $buyer->total_co2_saved, 0.01);
    }
}
