<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\FeedbackReport;
use App\Models\Merchant;
use App\Models\SurpriseBox;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

final class Phase12AdminAndFeedbackTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_login_redirects_to_kemitraan_and_blocks_all_operational_actions(): void
    {
        $this->seed(DatabaseSeeder::class);
        $admin = User::where('email', 'admin@sisarasa.id')->firstOrFail();
        $merchant = Merchant::firstOrFail();
        $box = SurpriseBox::firstOrFail();

        $this->post('/login', [
            'email' => 'admin@sisarasa.id',
            'password' => 'password',
        ])->assertRedirect('/kemitraan');

        $this->actingAs($admin);

        $this->get('/')->assertStatus(403);
        $this->get('/stok')->assertStatus(403);
        $this->get('/pesanan')->assertStatus(403);
        $this->post('/stok', [
            'merchant_id' => $merchant->id,
            'title' => 'Intervensi Admin',
            'original_price' => 30000,
            'discount_price' => 15000,
            'stock_available' => 1,
        ])->assertStatus(403);
        $this->patch("/stok/{$box->id}", ['stock_delta' => 1])->assertStatus(403);
        $this->patch("/merchants/{$merchant->id}/toggle-active")->assertStatus(403);
        $this->post('/pickup/verify', ['qr_token' => 'ANY'])->assertStatus(403);
    }

    public function test_buyer_driver_and_merchant_can_submit_feedback_and_admin_can_resolve(): void
    {
        $this->seed(DatabaseSeeder::class);

        $buyer = User::where('email', 'buyer@sisarasa.id')->firstOrFail();
        $driver = User::factory()->create(['role' => 'driver']);
        $merchantUser = User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $admin = User::where('email', 'admin@sisarasa.id')->firstOrFail();

        $buyerToken = $buyer->createToken('buyer-app')->plainTextToken;
        $buyerResp = $this->withToken($buyerToken)->postJson('/api/v1/feedback', [
            'category' => 'bug',
            'subject' => 'Notifikasi driver lambat muncul',
            'message' => 'Status mencari driver baru muncul setelah refresh manual beberapa detik.',
        ]);
        $buyerResp->assertStatus(201)
            ->assertJsonPath('data.reporter_role', 'buyer')
            ->assertJsonPath('data.status', 'open');

        $this->withToken($buyerToken)->getJson('/api/v1/feedback')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        $this->app->make('auth')->forgetGuards();

        $driverToken = $driver->createToken('driver-app')->plainTextToken;
        $this->withToken($driverToken)->postJson('/api/v1/feedback', [
            'category' => 'complaint',
            'subject' => 'Titik GPS gang sempit',
            'message' => 'Pin alamat pembeli berada 50 meter di belakang gang buntu.',
        ])->assertStatus(201)
            ->assertJsonPath('data.reporter_role', 'driver');

        $this->app->make('auth')->forgetGuards();

        $this->actingAs($merchantUser);
        $this->post('/laporan-mitra', [
            'category' => 'suggestion',
            'subject' => 'Tambah pengingat jadwal tutup',
            'message' => 'Mohon tambahkan notifikasi 30 menit sebelum jam tutup outlet berakhir.',
        ])->assertRedirect();

        $this->assertSame(3, FeedbackReport::count());

        // Merchant cannot access admin feedback management endpoint.
        $this->get('/laporan')->assertStatus(403);
        $report = FeedbackReport::firstOrFail();
        $this->patch("/laporan/{$report->id}", ['status' => 'resolved'])->assertStatus(403);

        // Admin views all reports across roles and updates one with a resolution note.
        $this->actingAs($admin);
        $this->get('/laporan')
            ->assertStatus(200)
            ->assertInertia(fn (Assert $page) => $page
                ->component('AdminFeedback')
                ->has('reports', 3));

        $this->patch("/laporan/{$report->id}", [
            'status' => 'resolved',
            'admin_note' => 'Sudah diperbaiki pada polling lifecycle v0.4.0.',
        ])->assertRedirect();

        $report->refresh();
        $this->assertSame('resolved', $report->status);
        $this->assertSame('Sudah diperbaiki pada polling lifecycle v0.4.0.', $report->admin_note);
        $this->assertSame($admin->id, (int) $report->resolved_by);
        $this->assertNotNull($report->resolved_at);
    }
}
