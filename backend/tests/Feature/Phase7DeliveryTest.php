<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Order;
use App\Models\SurpriseBox;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Phase7DeliveryTest extends TestCase
{
    use RefreshDatabase;

    public function test_delivery_checkout_driver_lifecycle_gps_tracking_and_rewards(): void
    {
        $this->seed(DatabaseSeeder::class);
        config(['services.midtrans.server_key' => '']);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $driver = User::where('email', 'driver@sisarasa.id')->firstOrFail();
        $secondDriver = User::factory()->create(['role' => 'driver']);
        $box = SurpriseBox::firstOrFail();

        $initialPoints = $buyer->points_balance;
        $initialCo2 = (float) $buyer->total_co2_saved;

        // 1. Quote endpoint returns distance and fee; >15km is rejected
        $this->getJson("/api/v1/boxes/{$box->id}/delivery-quote?lat=-7.825&lng=112.018")
            ->assertStatus(200)
            ->assertJsonStructure(['data' => ['distance_km', 'delivery_fee']]);

        $this->getJson("/api/v1/boxes/{$box->id}/delivery-quote?lat=-7.250&lng=112.750")
            ->assertStatus(422)
            ->assertJsonValidationErrors('delivery_latitude');

        // 2. Buyer creates delivery order
        $buyerToken = $buyer->createToken('buyer-phone')->plainTextToken;
        $createRes = $this->withToken($buyerToken)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
            'fulfillment_type' => 'delivery',
            'delivery_address' => 'Jl. Dhoho No. 18, Kota Kediri',
            'delivery_latitude' => -7.8220,
            'delivery_longitude' => 112.0150,
            'delivery_notes' => 'Taruh di pagar hijau',
        ]);

        $createRes->assertStatus(201)
            ->assertJsonPath('data.order.fulfillment_type', 'delivery')
            ->assertJsonPath('data.order.payment_status', 'paid')
            ->assertJsonPath('data.order.delivery_status', 'waiting_driver');

        $orderId = (int) $createRes->json('data.order.id');
        $deliveryFee = (float) $createRes->json('data.order.delivery_fee');
        $this->assertGreaterThanOrEqual(5000.0, $deliveryFee);
        $this->assertEquals($box->discount_price + $deliveryFee, $createRes->json('data.order.total_paid'));

        // Buyer cannot call driver endpoints
        $this->withToken($buyerToken)->getJson('/api/v1/driver/orders/available')->assertStatus(403);

        // Cashier self-pickup verification must reject delivery orders
        $order = Order::findOrFail($orderId);
        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $this->actingAs($merchantUser)->post('/pickup/verify', ['qr_token' => $order->qr_token])
            ->assertSessionHasErrors('qr_token');

        auth('web')->logout();
        $this->app->make('auth')->forgetGuards();

        // 3. Driver accepts order atomically; second driver cannot steal it
        $driverToken = $driver->createToken('driver-phone')->plainTextToken;
        $secondDriverToken = $secondDriver->createToken('driver-2')->plainTextToken;

        $this->withToken($driverToken)->getJson('/api/v1/driver/orders/available')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->withToken($driverToken)->postJson("/api/v1/driver/orders/{$orderId}/accept", [
            'latitude' => -7.8180,
            'longitude' => 112.0120,
        ])->assertStatus(200)
            ->assertJsonPath('data.delivery_status', 'assigned')
            ->assertJsonPath('data.driver_id', $driver->id);

        $this->app->make('auth')->forgetGuards();
        $this->withToken($secondDriverToken)->postJson("/api/v1/driver/orders/{$orderId}/accept")
            ->assertStatus(422);

        // 4. Driver updates live GPS & status + food condition
        $this->app->make('auth')->forgetGuards();
        $this->withToken($driverToken)->patchJson("/api/v1/driver/orders/{$orderId}/location", [
            'latitude' => -7.8195,
            'longitude' => 112.0135,
        ])->assertStatus(200)
            ->assertJsonPath('data.driver_latitude', -7.8195);

        $this->withToken($driverToken)->patchJson("/api/v1/driver/orders/{$orderId}/status", [
            'delivery_status' => 'on_the_way',
            'food_condition_status' => 'good',
            'food_condition_note' => 'Segel kotak roti utuh dan aman di tas thermal.',
        ])->assertStatus(422); // Must go through picking_up or allowed transition from assigned -> picking_up -> on_the_way? Let's verify allowed transition!

        $this->withToken($driverToken)->patchJson("/api/v1/driver/orders/{$orderId}/status", [
            'delivery_status' => 'picking_up',
            'food_condition_status' => 'good',
            'food_condition_note' => 'Paket sudah diambil dari kasir dalam kondisi segel utuh.',
        ])->assertStatus(200)
            ->assertJsonPath('data.delivery_status', 'picking_up');

        $this->withToken($driverToken)->patchJson("/api/v1/driver/orders/{$orderId}/status", [
            'delivery_status' => 'on_the_way',
            'food_condition_status' => 'fragile',
            'food_condition_note' => 'Sedang menuju lokasi; kotak pastry dijaga tetap tegak.',
            'latitude' => -7.8205,
            'longitude' => 112.0142,
        ])->assertStatus(200)
            ->assertJsonPath('data.delivery_status', 'on_the_way');

        // 5. Buyer polls tracking endpoint
        $this->app->make('auth')->forgetGuards();
        $this->withToken($buyerToken)->getJson("/api/v1/orders/{$orderId}/tracking")
            ->assertStatus(200)
            ->assertJsonPath('data.delivery_status', 'on_the_way')
            ->assertJsonPath('data.food_condition_status', 'fragile')
            ->assertJsonPath('data.driver.latitude', -7.8205)
            ->assertJsonPath('data.destination.address', 'Jl. Dhoho No. 18, Kota Kediri');

        // 6. Driver completes delivery -> rewards credited to buyer
        $this->app->make('auth')->forgetGuards();
        $this->withToken($driverToken)->patchJson("/api/v1/driver/orders/{$orderId}/status", [
            'delivery_status' => 'delivered',
        ])->assertStatus(200)
            ->assertJsonPath('data.delivery_status', 'delivered')
            ->assertJsonPath('data.order_status', 'picked_up');

        $buyer->refresh();
        $this->assertSame($initialPoints + 25, $buyer->points_balance);
        $this->assertEqualsWithDelta($initialCo2 + 1.25, (float) $buyer->total_co2_saved, 0.01);
    }
}
