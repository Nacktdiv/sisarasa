<?php

namespace Tests\Feature;

use App\Models\Merchant;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\SurpriseBox;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PortalTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_portal_pages_render_successfully(): void
    {
        $this->seed(DatabaseSeeder::class);
        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $this->actingAs($merchantUser);

        $this->get('/')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('stats.merchantsCount', 1)
                ->where('merchant.store_name', 'Roti Hangat Brawijaya')
                ->has('revenueChart', 7)
                ->has('topProducts', 1)
                ->where('topProducts.0.sold_count', 0));

        $this->get('/stok')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('StockManagement')
                ->has('boxes', 1)
                ->has('merchants', 1));

        $this->get('/pesanan')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('OrderConfirmation'));

        $this->get('/laporan-mitra')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('MerchantFeedback'));

        $this->get('/kemitraan')->assertStatus(403);
        $this->get('/analitik')->assertStatus(403);
        $this->get('/laporan')->assertStatus(403);

        $admin = User::where('email', 'admin@sisarasa.id')->firstOrFail();
        $this->actingAs($admin);

        $this->get('/')->assertStatus(403);
        $this->get('/stok')->assertStatus(403);
        $this->get('/pesanan')->assertStatus(403);
        $this->get('/laporan-mitra')->assertStatus(403);

        $this->get('/kemitraan')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('MerchantVerification')
                ->has('merchants', 1));

        $this->get('/analitik')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('AnalyticsAndClaims')
                ->where('metrics.totalMerchants', 1)
                ->where('halalBreakdown.verified_mui', 1));

        $this->get('/laporan')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('AdminFeedback'));
    }

    public function test_merchant_active_status_can_be_toggled(): void
    {
        $this->seed(DatabaseSeeder::class);
        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $this->actingAs($merchantUser);
        $merchant = Merchant::firstOrFail();
        $initial = $merchant->is_active;

        $this->patch("/merchants/{$merchant->id}/toggle-active")
            ->assertRedirect();

        $this->assertSame(! $initial, $merchant->fresh()->is_active);
    }

    public function test_cashier_can_verify_paid_pickup_token_and_reject_invalid_tokens(): void
    {
        $this->seed(DatabaseSeeder::class);
        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $this->actingAs($merchantUser);
        $buyer = User::where('role', 'buyer')->firstOrFail();
        $box = SurpriseBox::firstOrFail();

        $paidOrder = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $box->id,
            'qr_token' => 'SSR-ORDER-PAID-01',
            'payment_status' => 'paid',
            'order_status' => 'paid',
            'total_paid' => 18000,
        ]);

        $this->post('/pickup/verify', ['qr_token' => 'NON-EXISTENT'])
            ->assertSessionHasErrors('qr_token');

        $initialPoints = $buyer->points_balance;
        $this->post('/pickup/verify', ['qr_token' => 'ssr-order-paid-01'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame('picked_up', $paidOrder->fresh()->order_status);
        $this->assertNotNull($paidOrder->fresh()->picked_up_at);
        $this->assertSame($initialPoints + 25, $buyer->fresh()->points_balance);

        // Re-submitting an already picked-up order fails validation
        $this->post('/pickup/verify', ['qr_token' => 'SSR-ORDER-PAID-01'])
            ->assertSessionHasErrors('qr_token');
    }

    public function test_stock_crud_and_validation_work(): void
    {
        $this->seed(DatabaseSeeder::class);
        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $this->actingAs($merchantUser);
        $merchant = Merchant::firstOrFail();

        $this->post('/stok', [
            'merchant_id' => $merchant->id,
            'title' => 'Paket Pastry Invalid',
            'original_price' => 20000,
            'discount_price' => 30000,
            'stock_available' => 2,
        ])->assertSessionHasErrors('discount_price');

        $this->post('/stok', [
            'merchant_id' => $merchant->id,
            'title' => 'Paket Croissant Sore',
            'description' => '3 croissant artisan',
            'original_price' => 48000,
            'discount_price' => 19000,
            'stock_available' => 5,
        ])->assertRedirect();

        $created = SurpriseBox::where('title', 'Paket Croissant Sore')->firstOrFail();
        $this->assertSame(5, $created->stock_available);

        $this->patch("/stok/{$created->id}", ['stock_delta' => -2])
            ->assertRedirect();
        $this->assertSame(3, $created->fresh()->stock_available);

        $this->patch("/stok/{$created->id}", ['toggle_active' => true])
            ->assertRedirect();
        $this->assertFalse($created->fresh()->is_active);

        $this->delete("/stok/{$created->id}")->assertRedirect();
        $this->assertDatabaseMissing('surprise_boxes', ['id' => $created->id]);
    }

    public function test_halal_verification_and_quality_claims_and_csv_export(): void
    {
        $this->seed(DatabaseSeeder::class);
        $admin = User::where('email', 'admin@sisarasa.id')->firstOrFail();
        $this->actingAs($admin);
        $merchant = Merchant::firstOrFail();
        $buyer = User::where('role', 'buyer')->firstOrFail();
        $box = SurpriseBox::firstOrFail();

        $this->patch("/kemitraan/{$merchant->id}/halal", [
            'halal_status' => 'verified_mui',
            'halal_cert_number' => '',
            'is_active' => true,
        ])->assertSessionHasErrors('halal_cert_number');

        $this->patch("/kemitraan/{$merchant->id}/halal", [
            'halal_status' => 'self_declare',
            'halal_cert_number' => '',
            'is_active' => true,
        ])->assertRedirect();
        $this->assertSame('self_declare', $merchant->fresh()->halal_status);

        $order = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $box->id,
            'qr_token' => 'SSR-CLAIM-01',
            'payment_status' => 'paid',
            'order_status' => 'picked_up',
            'total_paid' => 18000,
        ]);

        $claim = QualityClaim::create([
            'order_id' => $order->id,
            'rating' => 2,
            'buyer_notes' => 'Tekstur roti basi saat diterima.',
            'refund_requested' => true,
            'photo_url' => 'https://example.com/claim.jpg',
            'ai_verdict_json' => ['summary' => 'Tekstur roti terlihat basi'],
            'claim_status' => 'pending',
        ]);

        // Admin cannot approve or reject refunds anymore; only owning Merchant decides.
        $this->patch("/klaim/{$claim->id}", ['claim_status' => 'approved'])
            ->assertStatus(403);

        $exportResponse = $this->get('/analitik/export');
        $exportResponse->assertStatus(200);
        $this->assertStringContainsString('text/csv', (string) $exportResponse->headers->get('content-type'));
        $this->assertStringContainsString('Roti Hangat Brawijaya', $exportResponse->streamedContent());

        $merchantOwner = $merchant->owner()->firstOrFail();
        $this->actingAs($merchantOwner);
        $this->patch("/klaim/{$claim->id}", ['claim_status' => 'approved'])
            ->assertRedirect();

        $this->assertSame('approved', $claim->fresh()->claim_status);
        $this->assertSame('refunded', $order->fresh()->order_status);
    }

    public function test_merchant_can_view_order_confirmation_page_scoped_to_owned_outlet(): void
    {
        $owner = User::factory()->create(['role' => 'merchant']);
        $otherOwner = User::factory()->create(['role' => 'merchant']);
        $buyer = User::factory()->create(['role' => 'buyer']);

        $ownedMerchant = Merchant::create([
            'user_id' => $owner->id,
            'store_name' => 'Toko Pagi Nusantara',
            'latitude' => -7.817,
            'longitude' => 112.011,
            'pickup_start_time' => '17:00',
            'pickup_end_time' => '20:00',
            'halal_status' => 'verified_mui',
            'is_active' => true,
        ]);

        $otherMerchant = Merchant::create([
            'user_id' => $otherOwner->id,
            'store_name' => 'Toko Tetangga',
            'latitude' => -7.818,
            'longitude' => 112.012,
            'pickup_start_time' => '17:00',
            'pickup_end_time' => '20:00',
            'halal_status' => 'self_declare',
            'is_active' => true,
        ]);

        $ownedBox = SurpriseBox::create([
            'merchant_id' => $ownedMerchant->id,
            'title' => 'Paket Roti Pagi',
            'original_price' => 30000,
            'discount_price' => 15000,
            'stock_available' => 3,
            'is_active' => true,
        ]);

        $otherBox = SurpriseBox::create([
            'merchant_id' => $otherMerchant->id,
            'title' => 'Paket Sebelah',
            'original_price' => 25000,
            'discount_price' => 12000,
            'stock_available' => 2,
            'is_active' => true,
        ]);

        Order::create([
            'user_id' => $buyer->id,
            'box_id' => $ownedBox->id,
            'qr_token' => 'SSR-CONF-01',
            'fulfillment_type' => 'pickup',
            'payment_status' => 'paid',
            'order_status' => 'paid',
            'total_paid' => 15000,
        ]);

        Order::create([
            'user_id' => $buyer->id,
            'box_id' => $otherBox->id,
            'qr_token' => 'SSR-OTHER-01',
            'fulfillment_type' => 'pickup',
            'payment_status' => 'paid',
            'order_status' => 'paid',
            'total_paid' => 12000,
        ]);

        $this->actingAs($buyer)
            ->get('/pesanan')
            ->assertStatus(403);

        $this->actingAs($owner)
            ->get('/pesanan')
            ->assertStatus(200)
            ->assertInertia(
                fn (\Inertia\Testing\AssertableInertia $page) => $page
                    ->component('OrderConfirmation')
                    ->has('orders', 1)
                    ->where('orders.0.qr_token', 'SSR-CONF-01')
                    ->where('summary.ready_pickup', 1),
            );

        $this->actingAs($owner)
            ->get('/')
            ->assertStatus(200)
            ->assertInertia(
                fn (Assert $page) => $page
                    ->component('Dashboard')
                    ->has('revenueChart', 7)
                    ->where('revenueChart.6.revenue', 15000)
                    ->where('revenueChart.6.orders_count', 1)
                    ->has('topProducts', 1)
                    ->where('topProducts.0.title', 'Paket Roti Pagi')
                    ->where('topProducts.0.sold_count', 1)
                    ->where('topProducts.0.revenue', 15000),
            );
    }
}
