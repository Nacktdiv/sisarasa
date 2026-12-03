<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Merchant;
use App\Models\SurpriseBox;
use App\Models\User;
use Carbon\Carbon;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

final class Phase14ProductOrderScheduleTest extends TestCase
{
    use RefreshDatabase;

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_merchant_can_set_and_update_order_schedule_per_product(): void
    {
        $this->seed(DatabaseSeeder::class);

        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $otherMerchant = User::factory()->create(['role' => 'merchant']);
        $admin = User::where('email', 'admin@sisarasa.id')->firstOrFail();
        $merchant = Merchant::where('user_id', $merchantUser->id)->firstOrFail();

        $this->actingAs($merchantUser);

        // Create product with explicit weekday & hour schedule
        $this->post('/stok', [
            'merchant_id' => $merchant->id,
            'title' => 'Roti Sore Spesial',
            'original_price' => 40000,
            'discount_price' => 18000,
            'stock_available' => 5,
            'order_days' => [1, 2, 3, 4, 5],
            'order_start_time' => '14:00',
            'order_end_time' => '20:00',
        ])->assertRedirect();

        $created = SurpriseBox::where('title', 'Roti Sore Spesial')->firstOrFail();
        $this->assertSame('14:00', $created->orderStartHm());
        $this->assertSame('20:00', $created->orderEndHm());
        $this->assertSame([1, 2, 3, 4, 5], $created->normalizedOrderDays());
        $this->assertSame('Sen–Jum · 14:00 - 20:00 WIB', $created->orderScheduleLabel());

        // Update schedule on existing product via full edit form
        $this->patch("/stok/{$created->id}", [
            'title' => 'Roti Sore Spesial Weekend',
            'description' => 'Khusus akhir pekan malam.',
            'original_price' => 42000,
            'discount_price' => 20000,
            'stock_available' => 7,
            'is_active' => true,
            'order_days' => [6, 7],
            'order_start_time' => '18:00',
            'order_end_time' => '21:30',
        ])->assertRedirect();

        $created->refresh();
        $this->assertSame('Roti Sore Spesial Weekend', $created->title);
        $this->assertSame([6, 7], $created->normalizedOrderDays());
        $this->assertSame('Sab–Min · 18:00 - 21:30 WIB', $created->orderScheduleLabel());

        // Non-owning merchant and admin cannot change this product's schedule
        $this->actingAs($otherMerchant);
        $this->patch("/stok/{$created->id}", [
            'schedule_only' => true,
            'order_start_time' => '08:00',
        ])->assertStatus(403);

        $this->actingAs($admin);
        $this->patch("/stok/{$created->id}", [
            'schedule_only' => true,
            'order_start_time' => '08:00',
        ])->assertStatus(403);
    }

    public function test_api_status_and_checkout_enforce_per_product_order_schedule(): void
    {
        $this->seed(DatabaseSeeder::class);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $merchant = Merchant::firstOrFail();

        // Friday (day 5), 14:00 - 19:00 WIB only
        $scheduledBox = SurpriseBox::create([
            'merchant_id' => $merchant->id,
            'title' => 'Paket Jumat Berkah',
            'edibility_status' => 'edible',
            'original_price' => 40000,
            'discount_price' => 15000,
            'stock_available' => 3,
            'order_days' => [5],
            'order_start_time' => '14:00',
            'order_end_time' => '19:00',
            'is_active' => true,
        ]);

        // Overnight Friday 22:00 - 02:00 WIB
        $overnightBox = SurpriseBox::create([
            'merchant_id' => $merchant->id,
            'title' => 'Paket Sahur Malam',
            'edibility_status' => 'edible',
            'original_price' => 30000,
            'discount_price' => 12000,
            'stock_available' => 2,
            'order_days' => [5],
            'order_start_time' => '22:00',
            'order_end_time' => '02:00',
            'is_active' => true,
        ]);

        $token = $buyer->createToken('test')->plainTextToken;

        // 1. Friday 11:00 WIB -> outside time window
        Carbon::setTestNow(Carbon::create(2026, 12, 4, 11, 0, 0, 'Asia/Jakarta'));

        $this->withToken($token)->getJson('/api/v1/boxes/nearby?lat=-7.817&lng=112.011&radius=5')
            ->assertStatus(200)
            ->assertJsonFragment([
                'id' => $scheduledBox->id,
                'is_order_open_now' => false,
                'order_schedule_label' => 'Jum · 14:00 - 19:00 WIB',
            ]);

        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $scheduledBox->id,
        ])->assertStatus(422)
            ->assertJsonValidationErrors('box_id');

        $this->assertSame(3, (int) $scheduledBox->fresh()->stock_available);

        // 2. Thursday 15:00 WIB -> right hour, wrong day
        Carbon::setTestNow(Carbon::create(2026, 12, 3, 15, 0, 0, 'Asia/Jakarta'));

        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $scheduledBox->id,
        ])->assertStatus(422)
            ->assertJsonValidationErrors('box_id');

        // 3. Friday 15:30 WIB -> valid day & window, checkout succeeds
        Carbon::setTestNow(Carbon::create(2026, 12, 4, 15, 30, 0, 'Asia/Jakarta'));

        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $scheduledBox->id,
        ])->assertStatus(201);

        $this->assertSame(2, (int) $scheduledBox->fresh()->stock_available);

        // 4. Saturday 01:00 WIB -> still inside Friday overnight window (22:00 - 02:00)
        Carbon::setTestNow(Carbon::create(2026, 12, 5, 1, 0, 0, 'Asia/Jakarta'));
        $this->assertTrue($overnightBox->isAcceptingOrdersAt());

        $this->withToken($token)->postJson('/api/v1/orders', [
            'box_id' => $overnightBox->id,
        ])->assertStatus(201);

        // 5. Saturday 03:00 WIB -> past overnight window
        Carbon::setTestNow(Carbon::create(2026, 12, 5, 3, 0, 0, 'Asia/Jakarta'));
        $this->assertFalse($overnightBox->isAcceptingOrdersAt());
    }
}
