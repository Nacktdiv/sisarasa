<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\Merchant;
use App\Models\SurpriseBox;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase6BoxSampleVerificationTest extends TestCase
{
    use RefreshDatabase;

    private const ONE_BY_ONE_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

    private function fakeSampleUpload(string $filename = 'sample.png'): UploadedFile
    {
        $bytes = base64_decode(self::ONE_BY_ONE_PNG_BASE64, true);
        $this->assertIsString($bytes);

        return UploadedFile::fake()->createWithContent($filename, $bytes);
    }

    public function test_merchant_can_analyze_edible_and_compost_samples_and_store_within_ai_price_bounds(): void
    {
        $this->seed(DatabaseSeeder::class);
        Storage::fake('public');

        config([
            'services.gemini.api_key' => 'test-gemma-key',
            'services.gemini.model' => 'gemma-4-26b-a4b-it',
        ]);

        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $merchant = Merchant::where('user_id', $merchantUser->id)->firstOrFail();

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::sequence()
                ->push([
                    'candidates' => [[
                        'content' => [
                            'parts' => [[
                                'text' => "<SISARASA_OUTPUT>\n".json_encode([
                                    'quality_score' => 88,
                                    'edibility_status' => 'edible',
                                    'suggested_price_min' => 14000,
                                    'suggested_price_max' => 22000,
                                    'summary' => 'Roti tawar & croissant masih sangat segar dan layak konsumsi.',
                                ])."\n</SISARASA_OUTPUT>",
                            ]],
                        ],
                    ]],
                ], 200)
                ->push([
                    'candidates' => [[
                        'content' => [
                            'parts' => [[
                                'text' => "<SISARASA_OUTPUT>\n".json_encode([
                                    'quality_score' => 28,
                                    'edibility_status' => 'inedible_compost_feed',
                                    'suggested_price_min' => 3000,
                                    'suggested_price_max' => 7000,
                                    'summary' => 'Roti berkerak dan mulai berjamur; cocok untuk pakan ternak atau kompos.',
                                ])."\n</SISARASA_OUTPUT>",
                            ]],
                        ],
                    ]],
                ], 200),
        ]);

        // 1. Web Portal sample analysis (edible)
        $this->actingAs($merchantUser);
        $edibleRes = $this->postJson('/stok/analyze-sample', [
            'merchant_id' => $merchant->id,
            'title' => 'Paket Roti Malam',
            'original_price' => 45000,
            'produced_at' => now('Asia/Jakarta')->subHours(2)->format('Y-m-d\TH:i'),
            'storage_condition' => 'closed_room_temp',
            'photo' => $this->fakeSampleUpload('roti-segar.png'),
        ]);

        $edibleRes->assertStatus(200)
            ->assertJsonPath('data.quality_score', 88)
            ->assertJsonPath('data.edibility_status', 'edible')
            ->assertJsonPath('data.suggested_price_min', 14000)
            ->assertJsonPath('data.suggested_price_max', 22000);

        $ediblePhotoUrl = (string) $edibleRes->json('data.sample_photo_url');
        $this->assertStringStartsWith('/storage/box-samples/', $ediblePhotoUrl);

        // Price outside AI slider bounds must be rejected
        $this->post('/stok', [
            'merchant_id' => $merchant->id,
            'title' => 'Paket Roti Malam',
            'original_price' => 45000,
            'discount_price' => 30000,
            'stock_available' => 3,
            'sample_photo_url' => $ediblePhotoUrl,
            'edibility_status' => 'edible',
            'quality_score' => 88,
            'ai_price_min' => 14000,
            'ai_price_max' => 22000,
        ])->assertSessionHasErrors('discount_price');

        // Price chosen within slider bounds succeeds
        $this->post('/stok', [
            'merchant_id' => $merchant->id,
            'title' => 'Paket Roti Malam',
            'original_price' => 45000,
            'discount_price' => 17500,
            'stock_available' => 3,
            'sample_photo_url' => $ediblePhotoUrl,
            'edibility_status' => 'edible',
            'quality_score' => 88,
            'ai_price_min' => 14000,
            'ai_price_max' => 22000,
            'ai_summary' => 'Roti tawar & croissant masih sangat segar dan layak konsumsi.',
        ])->assertRedirect();

        // 2. API sample analysis (inedible -> compost/feed) + buyer forbidden
        auth()->logout();
        $this->app->make('auth')->forgetGuards();

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $buyerToken = $buyer->createToken('test')->plainTextToken;
        $this->withToken($buyerToken)->post('/api/v1/merchant/boxes/analyze-sample', [
            'original_price' => 40000,
            'photo' => $this->fakeSampleUpload('buyer.png'),
        ], ['Accept' => 'application/json'])->assertStatus(403);

        $this->app->make('auth')->forgetGuards();

        $merchantToken = $merchantUser->createToken('test')->plainTextToken;
        $compostRes = $this->withToken($merchantToken)->post('/api/v1/merchant/boxes/analyze-sample', [
            'title' => 'Sisa Kulit Roti & Ampas',
            'original_price' => 40000,
            'photo' => $this->fakeSampleUpload('ampas.png'),
        ], ['Accept' => 'application/json']);

        $compostRes->assertStatus(200)
            ->assertJsonPath('data.quality_score', 28)
            ->assertJsonPath('data.edibility_status', 'inedible_compost_feed');

        SurpriseBox::create([
            'merchant_id' => $merchant->id,
            'title' => 'Sisa Kulit Roti (Pakan/Kompos)',
            'sample_photo_url' => $compostRes->json('data.sample_photo_url'),
            'edibility_status' => 'inedible_compost_feed',
            'quality_score' => 28,
            'ai_price_min' => 3000,
            'ai_price_max' => 7000,
            'original_price' => 40000,
            'discount_price' => 5000,
            'stock_available' => 5,
            'is_active' => true,
        ]);

        $this->getJson('/api/v1/boxes/nearby?lat=-7.817&lng=112.011&radius=3&edibility_status=inedible_compost_feed')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.edibility_status', 'inedible_compost_feed')
            ->assertJsonPath('data.0.quality_score', 28);
    }
}
