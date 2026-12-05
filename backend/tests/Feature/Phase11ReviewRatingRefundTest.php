<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Jobs\EvaluateQualityClaimJob;
use App\Models\Merchant;
use App\Models\Order;
use App\Models\QualityClaim;
use App\Models\SurpriseBox;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

final class Phase11ReviewRatingRefundTest extends TestCase
{
    use RefreshDatabase;

    public function test_buyer_can_submit_star_review_without_refund_and_ratings_accumulate_for_box_and_merchant(): void
    {
        Storage::fake('public');
        Queue::fake();

        $merchantOwner = User::factory()->create(['role' => 'merchant']);
        $buyerOne = User::factory()->create(['role' => 'buyer']);
        $buyerTwo = User::factory()->create(['role' => 'buyer']);

        $merchant = Merchant::create([
            'user_id' => $merchantOwner->id,
            'store_name' => 'Warung Pangan Sejahtera',
            'latitude' => -7.817,
            'longitude' => 112.011,
            'pickup_start_time' => '17:00',
            'pickup_end_time' => '21:00',
            'halal_status' => 'verified_mui',
            'is_active' => true,
        ]);

        $boxOne = SurpriseBox::create([
            'merchant_id' => $merchant->id,
            'title' => 'Paket Sore Hemat',
            'edibility_status' => 'edible',
            'original_price' => 40000,
            'discount_price' => 18000,
            'stock_available' => 5,
            'is_active' => true,
        ]);

        $boxTwo = SurpriseBox::create([
            'merchant_id' => $merchant->id,
            'title' => 'Paket Kompos Organik',
            'edibility_status' => 'compost_only',
            'original_price' => 15000,
            'discount_price' => 5000,
            'stock_available' => 5,
            'is_active' => true,
        ]);

        $deliveredOrder = Order::create([
            'user_id' => $buyerOne->id,
            'box_id' => $boxOne->id,
            'qr_token' => 'SSR-REV-DELIV-01',
            'fulfillment_type' => 'delivery',
            'payment_status' => 'paid',
            'order_status' => 'paid',
            'delivery_status' => 'delivered',
            'total_paid' => 23000,
        ]);

        $pickedUpOrder = Order::create([
            'user_id' => $buyerTwo->id,
            'box_id' => $boxTwo->id,
            'qr_token' => 'SSR-REV-PICK-02',
            'fulfillment_type' => 'pickup',
            'payment_status' => 'paid',
            'order_status' => 'picked_up',
            'total_paid' => 5000,
            'picked_up_at' => now(),
        ]);

        $tokenOne = $buyerOne->createToken('test')->plainTextToken;
        $respOne = $this->withToken($tokenOne)->post("/api/v1/orders/{$deliveredOrder->id}/claims", [
            'photo' => $this->fakePngUpload('diterima-bagus.png'),
            'rating' => 5,
            'refund_requested' => false,
            'notes' => 'Pengantaran cepat dan masih hangat.',
        ], ['Accept' => 'application/json']);

        $respOne->assertStatus(201)
            ->assertJsonPath('data.rating', 5)
            ->assertJsonPath('data.refund_requested', false)
            ->assertJsonPath('data.claim_status', 'none');

        Queue::assertPushed(EvaluateQualityClaimJob::class);

        $boxOne->refresh();
        $merchant->refresh();
        $this->assertSame(5.0, (float) $boxOne->rating_avg);
        $this->assertSame(1, (int) $boxOne->rating_count);
        $this->assertSame(5.0, (float) $merchant->reputation_score);
        $this->assertSame(1, (int) $merchant->rating_count);

        $this->app->make('auth')->forgetGuards();

        $tokenTwo = $buyerTwo->createToken('test')->plainTextToken;
        $respTwo = $this->withToken($tokenTwo)->post("/api/v1/orders/{$pickedUpOrder->id}/claims", [
            'photo' => $this->fakePngUpload('kompos-ok.png'),
            'rating' => 3,
            'refund_requested' => false,
            'notes' => 'Sisa sayuran sesuai deskripsi kompos.',
        ], ['Accept' => 'application/json']);

        $respTwo->assertStatus(201)
            ->assertJsonPath('data.rating', 3)
            ->assertJsonPath('data.claim_status', 'none');

        $boxTwo->refresh();
        $merchant->refresh();
        $this->assertSame(3.0, (float) $boxTwo->rating_avg);
        $this->assertSame(1, (int) $boxTwo->rating_count);
        $this->assertSame(4.0, (float) $merchant->reputation_score);
        $this->assertSame(2, (int) $merchant->rating_count);
    }

    public function test_ai_compares_received_photo_against_seller_claim_and_only_owning_merchant_decides_refund(): void
    {
        Storage::fake('public');
        config()->set('services.gemini.api_key', 'test-gemini-key');
        config()->set('services.gemini.model', 'gemma-4-26b-a4b-it');

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => "<SISARASA_OUTPUT>\n{\"matches_seller_claim\":false,\"consistency_verdict\":\"tidak_sesuai_klaim\",\"condition\":\"spoiled\",\"recommendation\":\"approve_refund\",\"confidence\":0.94,\"summary\":\"Penjual mengklaim layak makan, namun foto memperlihatkan jamur kehijauan pada roti.\"}\n</SISARASA_OUTPUT>",
                        ]],
                    ],
                ]],
            ], 200),
        ]);

        $owner = User::factory()->create(['role' => 'merchant']);
        $otherMerchantOwner = User::factory()->create(['role' => 'merchant']);
        $admin = User::factory()->create(['role' => 'admin']);
        $buyer = User::factory()->create(['role' => 'buyer']);

        $merchant = Merchant::create([
            'user_id' => $owner->id,
            'store_name' => 'Bakery Harmoni',
            'latitude' => -7.817,
            'longitude' => 112.011,
            'pickup_start_time' => '17:00',
            'pickup_end_time' => '21:00',
            'halal_status' => 'verified_mui',
            'is_active' => true,
        ]);

        $box = SurpriseBox::create([
            'merchant_id' => $merchant->id,
            'title' => 'Roti Manis Sore',
            'edibility_status' => 'edible',
            'original_price' => 30000,
            'discount_price' => 15000,
            'stock_available' => 4,
            'is_active' => true,
        ]);

        $order = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $box->id,
            'qr_token' => 'SSR-MISMATCH-01',
            'fulfillment_type' => 'pickup',
            'payment_status' => 'paid',
            'order_status' => 'picked_up',
            'total_paid' => 15000,
            'picked_up_at' => now(),
        ]);

        $buyerToken = $buyer->createToken('test')->plainTextToken;
        $claimResp = $this->withToken($buyerToken)->post("/api/v1/orders/{$order->id}/claims", [
            'photo' => $this->fakePngUpload('jamur.png'),
            'rating' => 1,
            'refund_requested' => true,
            'notes' => 'Roti berjamur padahal ditulis layak makan.',
        ], ['Accept' => 'application/json']);

        $claimResp->assertStatus(201)
            ->assertJsonPath('data.claim_status', 'pending')
            ->assertJsonPath('data.ai_verdict_json.matches_seller_claim', false)
            ->assertJsonPath('data.ai_verdict_json.consistency_verdict', 'tidak_sesuai_klaim');

        $claimId = (int) $claimResp->json('data.id');
        $claim = QualityClaim::findOrFail($claimId);

        // Admin cannot approve or reject refund requests.
        $this->actingAs($admin);
        $this->patch("/klaim/{$claim->id}", ['claim_status' => 'approved'])
            ->assertStatus(403);

        // Other merchant cannot decide on another outlet's claim.
        $this->actingAs($otherMerchantOwner);
        $this->patch("/klaim/{$claim->id}", ['claim_status' => 'approved'])
            ->assertStatus(403);

        // Owning merchant decides on the refund request.
        $this->actingAs($owner);
        $this->patch("/klaim/{$claim->id}", ['claim_status' => 'approved'])
            ->assertRedirect();

        $claim->refresh();
        $this->assertSame('approved', $claim->claim_status);
        $this->assertSame($owner->id, (int) $claim->resolved_by);
        $this->assertNotNull($claim->resolved_at);
        $this->assertSame('refunded', $order->fresh()->order_status);
    }

    public function test_nearby_and_merchant_endpoints_return_actual_ratings_and_sold_counts_without_dummy_defaults(): void
    {
        $owner = User::factory()->create(['role' => 'merchant']);
        $buyer = User::factory()->create(['role' => 'buyer']);

        $merchant = Merchant::create([
            'user_id' => $owner->id,
            'store_name' => 'Toko Aktual Kediri',
            'latitude' => -7.817,
            'longitude' => 112.011,
            'pickup_start_time' => '17:00',
            'pickup_end_time' => '21:00',
            'halal_status' => 'verified_mui',
            'halal_cert_number' => 'ID35110000123450126',
            'reputation_score' => 4.95,
            'rating_count' => 0,
            'is_active' => true,
        ]);

        $box = SurpriseBox::create([
            'merchant_id' => $merchant->id,
            'title' => 'Paket Aktual Sore',
            'edibility_status' => 'edible',
            'original_price' => 30000,
            'discount_price' => 15000,
            'stock_available' => 5,
            'is_active' => true,
        ]);

        // Unrated + 0 paid orders must return 0 / null even when DB reputation_score column had default/dummy value.
        $this->getJson('/api/v1/boxes/nearby?lat=-7.817&lng=112.011&radius=3')
            ->assertStatus(200)
            ->assertJsonPath('data.0.sold_count', 0)
            ->assertJsonPath('data.0.rating_avg', null)
            ->assertJsonPath('data.0.rating_count', 0)
            ->assertJsonPath('data.0.merchant.rating_count', 0)
            ->assertJsonPath('data.0.merchant.reputation_score', 0);

        $paidOrder = Order::create([
            'user_id' => $buyer->id,
            'box_id' => $box->id,
            'qr_token' => 'SSR-ACTUAL-01',
            'fulfillment_type' => 'pickup',
            'payment_status' => 'paid',
            'order_status' => 'picked_up',
            'total_paid' => 15000,
            'picked_up_at' => now(),
        ]);

        QualityClaim::create([
            'order_id' => $paidOrder->id,
            'rating' => 4,
            'buyer_notes' => 'Enak dan bersih.',
            'refund_requested' => false,
            'photo_url' => '/storage/claims/test.jpg',
            'claim_status' => 'none',
        ]);

        $this->getJson('/api/v1/boxes/nearby?lat=-7.817&lng=112.011&radius=3')
            ->assertStatus(200)
            ->assertJsonPath('data.0.sold_count', 1)
            ->assertJsonPath('data.0.rating_avg', 4)
            ->assertJsonPath('data.0.rating_count', 1)
            ->assertJsonPath('data.0.merchant.rating_count', 1)
            ->assertJsonPath('data.0.merchant.reputation_score', 4);

        $this->getJson("/api/v1/merchants/{$merchant->id}?lat=-7.817&lng=112.011")
            ->assertStatus(200)
            ->assertJsonPath('data.merchant.rating_count', 1)
            ->assertJsonPath('data.merchant.reputation_score', 4)
            ->assertJsonPath('data.boxes.0.sold_count', 1)
            ->assertJsonPath('data.boxes.0.rating_count', 1);
    }

    private function fakePngUpload(string $filename): UploadedFile
    {
        $tinyPng = base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        );

        return UploadedFile::fake()->createWithContent($filename, $tinyPng ?: 'png');
    }
}
