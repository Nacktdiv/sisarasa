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
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase10FreshnessAndPaymentHelpTest extends TestCase
{
    use RefreshDatabase;

    private const ONE_BY_ONE_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    private function fakeSample(string $name = 'sample.png'): UploadedFile
    {
        $bytes = base64_decode(self::ONE_BY_ONE_PNG_BASE64, true);
        $this->assertIsString($bytes);

        return UploadedFile::fake()->createWithContent($name, $bytes);
    }

    public function test_seller_freshness_and_storage_required_on_portal_and_affect_ai_prompt_and_fallback(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');

        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $merchant = Merchant::where('user_id', $merchantUser->id)->firstOrFail();

        $this->actingAs($merchantUser);

        // Missing produced_at & storage_condition must fail validation on portal sample analysis.
        $this->postJson('/stok/analyze-sample', [
            'merchant_id' => $merchant->id,
            'original_price' => 40000,
            'photo' => $this->fakeSample(),
        ])->assertStatus(422)->assertJsonValidationErrors(['produced_at', 'storage_condition']);

        // When GEMINI_API_KEY is empty, fallback uses age + storage condition safely (>18h open room temp -> compost/feed).
        config(['services.gemini.api_key' => '']);
        $staleRes = $this->postJson('/stok/analyze-sample', [
            'merchant_id' => $merchant->id,
            'title' => 'Roti Manis Kemarin',
            'original_price' => 40000,
            'produced_at' => now('Asia/Jakarta')->subHours(20)->format('Y-m-d\TH:i'),
            'storage_condition' => 'open_display_room_temp',
            'storage_detail' => 'Ditaruh di meja kayu terbuka',
            'photo' => $this->fakeSample(),
        ])->assertStatus(200);

        $staleRes->assertJsonPath('data.edibility_status', 'inedible_compost_feed');

        // When Gemma is configured, prompt includes production age and storage conditions.
        config([
            'services.gemini.api_key' => 'test-gemma-key',
            'services.gemini.model' => 'gemma-4-26b-a4b-it',
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => "<SISARASA_OUTPUT>{\"quality_score\": 86, \"edibility_status\": \"edible\", \"suggested_price_min\": 15000, \"suggested_price_max\": 22000, \"summary\": \"Disimpan di kulkas 3 jam lalu, masih segar.\"}</SISARASA_OUTPUT>",
                        ]],
                    ],
                ]],
            ], 200),
        ]);

        $freshRes = $this->postJson('/stok/analyze-sample', [
            'merchant_id' => $merchant->id,
            'title' => 'Puding Susu Chiller',
            'original_price' => 40000,
            'produced_at' => now('Asia/Jakarta')->subHours(3)->format('Y-m-d\TH:i'),
            'storage_condition' => 'chiller_fridge',
            'storage_detail' => 'Showcase pendingin 3C',
            'photo' => $this->fakeSample(),
        ])->assertStatus(200);

        $freshRes->assertJsonPath('data.edibility_status', 'edible')
            ->assertJsonPath('data.quality_score', 86);

        Http::assertSent(function ($request): bool {
            $prompt = (string) ($request['contents'][0]['parts'][0]['text'] ?? '');

            return str_contains($prompt, 'Kulkas / Chiller')
                && str_contains($prompt, 'Showcase pendingin 3C')
                && str_contains($prompt, 'Waktu inspeksi saat ini:');
        });
    }

    public function test_six_stage_lifecycle_strict_guards_and_midtrans_payment_help_retry_and_sandbox(): void
    {
        $this->seed(DatabaseSeeder::class);

        config([
            'services.midtrans.server_key' => 'SB-Mid-server-test-key',
            'services.midtrans.is_production' => false,
        ]);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $driver = User::where('email', 'driver@sisarasa.id')->firstOrFail();
        $box = SurpriseBox::where('stock_available', '>', 0)->firstOrFail();

        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::sequence()
                ->push(['token' => 'snap-tok-1', 'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/tok-1'], 201)
                ->push(['token' => 'snap-tok-2', 'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/tok-2'], 201),
            'https://api.sandbox.midtrans.com/v2/*' => Http::response(['status_code' => '404'], 404),
        ]);

        $buyerToken = $buyer->createToken('buyer')->plainTextToken;
        $checkoutRes = $this->withToken($buyerToken)->postJson('/api/v1/orders', [
            'box_id' => $box->id,
            'fulfillment_type' => 'delivery',
            'delivery_address' => 'Jl. Dhoho No. 10, Kediri',
            'delivery_latitude' => -7.819,
            'delivery_longitude' => 112.012,
        ])->assertStatus(201);

        $orderId = (int) $checkoutRes->json('data.order.id');
        $qrToken = (string) $checkoutRes->json('data.order.qr_token');

        $checkoutRes->assertJsonPath('data.order.lifecycle_status', 'belum_dibayar')
            ->assertJsonPath('data.order.payment_attempts', 1)
            ->assertJsonPath('data.order.sandbox_payment_enabled', true);

        // Unpaid order MUST NOT appear to drivers or allow accept.
        $this->app->make('auth')->forgetGuards();
        $driverToken = $driver->createToken('driver')->plainTextToken;
        $this->withToken($driverToken)->getJson('/api/v1/driver/orders/available')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        $this->withToken($driverToken)->postJson("/api/v1/driver/orders/{$orderId}/accept")
            ->assertStatus(422);

        // Payment help retry generates unique -R2 order_id for Midtrans Snap.
        $this->app->make('auth')->forgetGuards();
        $retryRes = $this->withToken($buyerToken)->postJson("/api/v1/orders/{$orderId}/payment-help", [
            'action' => 'retry_snap',
        ])->assertStatus(200);

        $retryRes->assertJsonPath('data.order.payment_attempts', 2)
            ->assertJsonPath('data.payment.redirect_url', 'https://app.sandbox.midtrans.com/snap/v2/vtweb/tok-2');

        $orderModel = Order::findOrFail($orderId);
        $this->assertSame("{$qrToken}-R2", $orderModel->midtrans_order_id);

        // Sandbox confirm blocked in production, allowed in non-production.
        config(['services.midtrans.is_production' => true]);
        $this->withToken($buyerToken)->postJson("/api/v1/orders/{$orderId}/payment-help", [
            'action' => 'sandbox_confirm',
        ])->assertStatus(403);

        config(['services.midtrans.is_production' => false]);
        // Also verify webhook resolves retried midtrans_order_id (`{$qrToken}-R2`) into mencari_driver!
        $gross = number_format((float) $orderModel->total_paid, 2, '.', '');
        $sig = hash('sha512', "{$qrToken}-R2200{$gross}SB-Mid-server-test-key");
        $this->postJson('/api/v1/webhooks/midtrans', [
            'order_id' => "{$qrToken}-R2",
            'status_code' => '200',
            'gross_amount' => $gross,
            'signature_key' => $sig,
            'transaction_status' => 'settlement',
        ])->assertStatus(200);

        $this->withToken($buyerToken)->getJson("/api/v1/orders/{$orderId}")
            ->assertStatus(200)
            ->assertJsonPath('data.lifecycle_status', 'mencari_driver');

        // Driver completes strict sequence: mencari_driver -> diproses -> diambil -> diantar -> diterima.
        $this->app->make('auth')->forgetGuards();
        $this->withToken($driverToken)->postJson("/api/v1/driver/orders/{$orderId}/accept", [
            'latitude' => -7.817,
            'longitude' => 112.011,
        ])->assertStatus(200)->assertJsonPath('data.lifecycle_status', 'diproses');

        $this->withToken($driverToken)->patchJson("/api/v1/driver/orders/{$orderId}/status", [
            'delivery_status' => 'picking_up',
        ])->assertStatus(200)->assertJsonPath('data.lifecycle_status', 'diambil');

        $this->withToken($driverToken)->patchJson("/api/v1/driver/orders/{$orderId}/status", [
            'delivery_status' => 'on_the_way',
        ])->assertStatus(200)->assertJsonPath('data.lifecycle_status', 'diantar');

        $this->withToken($driverToken)->patchJson("/api/v1/driver/orders/{$orderId}/status", [
            'delivery_status' => 'delivered',
        ])->assertStatus(200)->assertJsonPath('data.lifecycle_status', 'diterima');
    }
}
