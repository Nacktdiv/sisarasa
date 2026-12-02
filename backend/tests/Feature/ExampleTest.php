<?php

namespace Tests\Feature;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_dashboard_returns_a_successful_response(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->get('/')->assertRedirect('/login');

        $merchantUser = \App\Models\User::where('email', 'mitra@sisarasa.id')->firstOrFail();
        $this->actingAs($merchantUser)->get('/')->assertStatus(200);
    }

    public function test_api_v1_health_returns_ok(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertStatus(200)
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('service', 'sisarasa-api')
            ->assertJsonPath('database', 'ok');
    }

    public function test_nearby_boxes_endpoint_returns_seeded_boxes(): void
    {
        $this->seed(DatabaseSeeder::class);

        $response = $this->getJson('/api/v1/boxes/nearby?lat=-7.817&lng=112.011&radius=3');

        $response->assertStatus(200)
            ->assertJsonPath('meta.count', 1)
            ->assertJsonPath('data.0.merchant.store_name', 'Roti Hangat Brawijaya');
    }
}
