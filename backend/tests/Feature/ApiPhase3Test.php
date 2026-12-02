<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Jobs\EvaluateQualityClaimJob;
use App\Jobs\NotifyNearbyBuyersJob;
use App\Models\Bookmark;
use App\Models\Merchant;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\SurpriseBox;
use App\Models\User;
use App\Services\QualityClaimService;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ApiPhase3Test extends TestCase
{
    use RefreshDatabase;

    private const ONE_BY_ONE_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    private function fakePngUpload(string $filename = 'claim.png'): UploadedFile
    {
        $bytes = base64_decode(self::ONE_BY_ONE_PNG_BASE64, true);
        $this->assertIsString($bytes);

        return UploadedFile::fake()->createWithContent($filename, $bytes);
    }

    public function test_quality_claim_submission_validates_ownership_pickup_status_and_uniqueness(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');
        Queue::fake();

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $otherBuyer = User::factory()->create(['role' => 'buyer']);
        $box = SurpriseBox::firstOrFail();

        $paidOrder = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $box->id,
            'qr_token' => 'SSR-PAID-NO-PICKUP',
            'payment_status' => 'paid',
            'order_status' => 'paid',
            'total_paid' => 18000,
        ]);

        $pickedUpOrder = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $box->id,
            'qr_token' => 'SSR-PICKED-01',
            'payment_status' => 'paid',
            'order_status' => 'picked_up',
            'total_paid' => 18000,
            'picked_up_at' => now(),
        ]);

        $otherToken = $otherBuyer->createToken('test')->plainTextToken;
        $this->withToken($otherToken)->post("/api/v1/orders/{$pickedUpOrder->id}/claims", [
            'photo' => $this->fakePngUpload('other.png'),
        ], ['Accept' => 'application/json'])->assertStatus(403);

        $this->app->make('auth')->forgetGuards();

        $buyerToken = $buyer->createToken('test')->plainTextToken;
        $this->withToken($buyerToken)->post("/api/v1/orders/{$paidOrder->id}/claims", [
            'photo' => $this->fakePngUpload('early-claim.png'),
            'rating' => 2,
            'refund_requested' => true,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('order_status');

        $this->assertCount(0, Storage::disk('public')->allFiles('claims'));

        $response = $this->withToken($buyerToken)->post("/api/v1/orders/{$pickedUpOrder->id}/claims", [
            'photo' => $this->fakePngUpload('roti-berjamur.png'),
            'rating' => 2,
            'refund_requested' => true,
            'latitude' => -7.8170,
            'longitude' => 112.0110,
            'notes' => 'Tekstur roti terasa sangat keras dan berbau asam.',
        ], ['Accept' => 'application/json']);

        $response->assertStatus(201)
            ->assertJsonPath('data.order_id', $pickedUpOrder->id)
            ->assertJsonPath('data.claim_status', 'pending');

        $photoUrl = (string) $response->json('data.photo_url');
        $this->assertStringStartsWith('/storage/claims/', $photoUrl);
        $this->assertCount(1, Storage::disk('public')->allFiles('claims'));

        Queue::assertPushed(EvaluateQualityClaimJob::class, function (EvaluateQualityClaimJob $job) use ($response): bool {
            return $job->claimId === (int) $response->json('data.id')
                && $job->buyerNotes === 'Tekstur roti terasa sangat keras dan berbau asam.';
        });

        // Duplicate claim on the same order must fail without leaving an orphaned image file.
        $this->withToken($buyerToken)->post("/api/v1/orders/{$pickedUpOrder->id}/claims", [
            'photo' => $this->fakePngUpload('duplicate.png'),
            'rating' => 4,
            'refund_requested' => false,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('order_id');

        $this->assertCount(1, Storage::disk('public')->allFiles('claims'));

        $this->withToken($buyerToken)->getJson("/api/v1/orders/{$pickedUpOrder->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.quality_claim.id', (int) $response->json('data.id'));
    }

    public function test_gemini_vision_job_populates_fallback_when_api_key_is_empty(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');
        Http::fake();

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $box = SurpriseBox::firstOrFail();
        $order = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $box->id,
            'qr_token' => 'SSR-GEMINI-SKIP',
            'payment_status' => 'paid',
            'order_status' => 'picked_up',
            'total_paid' => 18000,
            'picked_up_at' => now(),
        ]);

        $stored = $this->fakePngUpload('fallback.png')->store('claims', 'public');
        $claim = QualityClaim::create([
            'order_id' => $order->id,
            'photo_url' => '/storage/'.$stored,
            'claim_status' => 'pending',
        ]);

        config(['services.gemini.api_key' => '']);
        (new EvaluateQualityClaimJob($claim->id))->handle(app(QualityClaimService::class));

        Http::assertNothingSent();
        $this->assertSame('skipped', $claim->fresh()->ai_verdict_json['status'] ?? null);
        $this->assertSame('manual_review', $claim->fresh()->ai_verdict_json['recommendation'] ?? null);
    }

    public function test_gemini_vision_job_evaluates_photo_and_surfaces_verdict_on_portal(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $box = SurpriseBox::firstOrFail();
        $order = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $box->id,
            'qr_token' => 'SSR-GEMINI-01',
            'payment_status' => 'paid',
            'order_status' => 'picked_up',
            'total_paid' => 18000,
            'picked_up_at' => now(),
        ]);

        $stored = $this->fakePngUpload('moldy-bread.png')->store('claims', 'public');
        $claim = QualityClaim::create([
            'order_id' => $order->id,
            'photo_url' => '/storage/'.$stored,
            'latitude' => -7.817,
            'longitude' => 112.011,
            'claim_status' => 'pending',
        ]);

        config([
            'services.gemini.api_key' => 'test-gemini-key',
            'services.gemini.model' => 'gemma-4-26b-a4b-it',
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => "<SISARASA_OUTPUT>\n".json_encode([
                                'condition' => 'spoiled',
                                'recommendation' => 'approve_refund',
                                'confidence' => 0.94,
                                'summary' => 'Terlihat bercak jamur pada permukaan roti; disarankan refund.',
                            ])."\n</SISARASA_OUTPUT>",
                        ]],
                    ],
                ]],
            ], 200),
        ]);

        (new EvaluateQualityClaimJob($claim->id, 'Ada bercak hijau di bagian atas roti'))->handle(app(QualityClaimService::class));

        Http::assertSent(function ($request): bool {
            $genConfig = $request['generationConfig'] ?? [];

            return $request->hasHeader('x-goog-api-key', 'test-gemini-key')
                && str_contains($request->url(), 'gemma-4-26b-a4b-it:generateContent')
                && ! array_key_exists('responseMimeType', $genConfig)
                && ! array_key_exists('responseSchema', $genConfig)
                && isset($request['contents'][0]['parts'][1]['inlineData']['data']);
        });

        $verdict = $claim->fresh()->ai_verdict_json;
        $this->assertSame('evaluated', $verdict['status'] ?? null);
        $this->assertSame('spoiled', $verdict['condition'] ?? null);
        $this->assertSame('approve_refund', $verdict['recommendation'] ?? null);
        $this->assertSame(0.94, $verdict['confidence'] ?? null);

        $admin = User::where('email', 'admin@sisarasa.id')->firstOrFail();
        $this->actingAs($admin)->get('/analitik')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('AnalyticsAndClaims')
                ->where('claims.0.ai_verdict_json.summary', 'Terlihat bercak jamur pada permukaan roti; disarankan refund.')
                ->where('claims.0.photo_url', '/storage/'.$stored));
    }

    public function test_whatsapp_webhook_validates_secret_and_executes_merchant_commands(): void
    {
        $this->seed(DatabaseSeeder::class);
        Queue::fake();
        Http::fake([
            'https://wa.gateway.local/*' => Http::response(['status' => 'sent'], 200),
        ]);

        config([
            'services.whatsapp.webhook_secret' => 'wa-secret-123',
            'services.whatsapp.gateway_url' => 'https://wa.gateway.local/messages',
            'services.whatsapp.token' => 'wa-token-xyz',
        ]);

        $merchant = Merchant::firstOrFail();
        $box = SurpriseBox::where('merchant_id', $merchant->id)->firstOrFail();

        $this->postJson('/api/v1/webhooks/whatsapp', [
            'from' => '6281234567890',
            'message' => 'STOK 7',
        ])->assertStatus(403);

        $this->withHeaders(['X-Webhook-Secret' => 'wrong-secret'])
            ->postJson('/api/v1/webhooks/whatsapp', [
                'from' => '6281234567890',
                'message' => 'STOK 7',
            ])->assertStatus(403);

        $this->withHeaders(['X-Webhook-Secret' => 'wa-secret-123'])
            ->postJson('/api/v1/webhooks/whatsapp', [
                'from' => '628999999999',
                'message' => 'STOK 7',
            ])->assertStatus(404);

        $this->withHeaders(['X-Webhook-Secret' => 'wa-secret-123'])
            ->postJson('/api/v1/webhooks/whatsapp', [
                'from' => '+6281234567890@s.whatsapp.net',
                'message' => 'stok 9',
            ])->assertStatus(200)
            ->assertJsonPath('data.command', 'stok')
            ->assertJsonPath('data.stock_available', 9);

        $this->assertSame(9, $box->fresh()->stock_available);
        $this->assertTrue($box->fresh()->is_active);
        Queue::assertPushed(NotifyNearbyBuyersJob::class, 1);

        $this->withHeaders(['X-Webhook-Secret' => 'wa-secret-123'])
            ->postJson('/api/v1/webhooks/whatsapp', [
                'from' => '081234567890',
                'message' => 'TUTUP',
            ])->assertStatus(200)
            ->assertJsonPath('data.command', 'tutup')
            ->assertJsonPath('data.is_active', false);

        $this->assertFalse($merchant->fresh()->is_active);

        $this->withHeaders(['X-Webhook-Secret' => 'wa-secret-123'])
            ->postJson('/api/v1/webhooks/whatsapp', [
                'from' => '6281234567890',
                'message' => 'BUKA',
            ])->assertStatus(200)
            ->assertJsonPath('data.command', 'buka')
            ->assertJsonPath('data.is_active', true);

        $this->assertTrue($merchant->fresh()->is_active);
        Queue::assertPushed(NotifyNearbyBuyersJob::class, 2);

        $this->withHeaders(['X-Webhook-Secret' => 'wa-secret-123'])
            ->postJson('/api/v1/webhooks/whatsapp', [
                'from' => '6281234567890',
                'message' => 'STOK 0',
            ])->assertStatus(200)
            ->assertJsonPath('data.command', 'stok')
            ->assertJsonPath('data.stock_available', 0);

        $this->assertSame(0, $box->fresh()->stock_available);
        $this->assertFalse($box->fresh()->is_active);
        Queue::assertPushed(NotifyNearbyBuyersJob::class, 2);

        $this->withHeaders(['X-Webhook-Secret' => 'wa-secret-123'])
            ->postJson('/api/v1/webhooks/whatsapp', [
                'from' => '6281234567890',
                'message' => 'HALO ADMIN',
            ])->assertStatus(200)
            ->assertJsonPath('data.command', 'unrecognized');

        $this->artisan('whatsapp:send-stock-reminders')
            ->expectsOutputToContain('Sent 1 daily stock reminders.')
            ->assertExitCode(0);

        Http::assertSent(fn ($request) => str_contains($request->url(), 'wa.gateway.local/messages')
            && $request->hasHeader('Authorization', 'Bearer wa-token-xyz'));
    }

    public function test_notify_nearby_buyers_job_skips_safely_when_fcm_project_id_is_empty(): void
    {
        $this->seed(DatabaseSeeder::class);
        Http::fake();

        $merchant = Merchant::firstOrFail();
        $box = SurpriseBox::firstOrFail();

        config([
            'services.fcm.project_id' => '',
            'services.fcm.credentials_path' => '',
        ]);

        (new NotifyNearbyBuyersJob($merchant->id, $box->id))->handle();
        Http::assertNothingSent();
    }

    public function test_notify_nearby_buyers_job_sends_fcm_v1_notifications_when_configured(): void
    {
        $this->seed(DatabaseSeeder::class);
        Cache::flush();

        $merchant = Merchant::firstOrFail();
        $box = SurpriseBox::firstOrFail();
        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $buyer->update(['fcm_token' => 'device-fcm-token-001']);
        Bookmark::create([
            'user_id' => $buyer->id,
            'merchant_id' => $merchant->id,
        ]);

        // Generate ephemeral RSA keypair so JWT signing runs without shipping static credentials.
        $keyResource = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $this->assertNotFalse($keyResource);
        openssl_pkey_export($keyResource, $privateKeyPem);

        $credFile = tempnam(sys_get_temp_dir(), 'sisarasa-fcm-');
        $this->assertNotFalse($credFile);
        file_put_contents($credFile, json_encode([
            'client_email' => 'fcm-test@sisarasa-dev.iam.gserviceaccount.com',
            'private_key' => $privateKeyPem,
            'token_uri' => 'https://oauth2.googleapis.com/token',
        ]));

        try {
            config([
                'services.fcm.project_id' => 'sisarasa-dev-project',
                'services.fcm.credentials_path' => $credFile,
            ]);

            Http::fake([
                'https://oauth2.googleapis.com/token' => Http::response([
                    'access_token' => 'oauth-access-token-123',
                    'expires_in' => 3600,
                ], 200),
                'https://fcm.googleapis.com/v1/projects/sisarasa-dev-project/messages:send' => Http::response([
                    'name' => 'projects/sisarasa-dev-project/messages/0:123',
                ], 200),
            ]);

            (new NotifyNearbyBuyersJob($merchant->id, $box->id))->handle();

            Http::assertSent(fn ($request) => $request->url() === 'https://oauth2.googleapis.com/token');
            Http::assertSent(function ($request) use ($merchant, $box): bool {
                return $request->url() === 'https://fcm.googleapis.com/v1/projects/sisarasa-dev-project/messages:send'
                    && $request->hasHeader('Authorization', 'Bearer oauth-access-token-123')
                    && ($request['message']['token'] ?? null) === 'device-fcm-token-001'
                    && ($request['message']['data']['merchant_id'] ?? null) === (string) $merchant->id
                    && ($request['message']['data']['box_id'] ?? null) === (string) $box->id;
            });
        } finally {
            @unlink($credFile);
        }
    }
}
