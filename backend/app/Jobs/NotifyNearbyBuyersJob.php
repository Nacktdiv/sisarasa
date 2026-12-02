<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Models\Bookmark;
use App\Models\Merchant;
use App\Models\SurpriseBox;
use App\Models\User;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Sends Firebase Cloud Messaging alerts when a merchant opens surplus stock.
 * Safely no-ops when FCM_PROJECT_ID or credentials are unconfigured.
 */
final class NotifyNearbyBuyersJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 2;

    public function __construct(
        public readonly int $merchantId,
        public readonly ?int $boxId = null,
    ) {}

    public function handle(): void
    {
        $projectId = trim((string) config('services.fcm.project_id', ''));
        if ($projectId === '') {
            return;
        }

        $merchant = Merchant::query()->find($this->merchantId);
        if (! $merchant || ! $merchant->is_active) {
            return;
        }

        $box = $this->resolveOpenBox($merchant);
        if (! $box) {
            return;
        }

        $tokens = $this->resolveRecipientTokens($merchant);
        if ($tokens === []) {
            return;
        }

        $accessToken = $this->fetchOAuthAccessToken();
        if ($accessToken === null) {
            return;
        }

        $endpoint = "https://fcm.googleapis.com/v1/projects/{$projectId}/messages:send";
        $priceFormatted = number_format((float) $box->discount_price, 0, ',', '.');

        foreach ($tokens as $fcmToken) {
            $response = Http::withToken($accessToken)
                ->acceptJson()
                ->timeout(10)
                ->post($endpoint, [
                    'message' => [
                        'token' => $fcmToken,
                        'notification' => [
                            'title' => "{$merchant->store_name} buka stok {$box->title}",
                            'body' => "Tersedia {$box->stock_available} box seharga Rp {$priceFormatted}. Pesan sebelum habis.",
                        ],
                        'data' => [
                            'type' => 'nearby_stock_open',
                            'merchant_id' => (string) $merchant->id,
                            'box_id' => (string) $box->id,
                        ],
                    ],
                ]);

            if (! $response->successful()) {
                Log::warning('Pengiriman notifikasi FCM gagal untuk token pembeli.', [
                    'merchant_id' => $merchant->id,
                    'status' => $response->status(),
                ]);
            }
        }
    }

    private function resolveOpenBox(Merchant $merchant): ?SurpriseBox
    {
        $query = SurpriseBox::query()
            ->where('merchant_id', $merchant->id)
            ->where('is_active', true)
            ->where('stock_available', '>', 0);

        if ($this->boxId !== null) {
            return $query->find($this->boxId);
        }

        return $query->latest('id')->first();
    }

    /**
     * @return list<string>
     */
    private function resolveRecipientTokens(Merchant $merchant): array
    {
        $bookmarkedUserIds = Bookmark::query()
            ->where('merchant_id', $merchant->id)
            ->pluck('user_id')
            ->all();

        $buyers = User::query()
            ->where('role', 'buyer')
            ->whereNotNull('fcm_token')
            ->where('fcm_token', '!=', '')
            ->get(['id', 'fcm_token']);

        // Prioritize followers who bookmarked this merchant so high-intent buyers notify first.
        $sorted = $buyers->sortByDesc(
            fn (User $buyer) => in_array($buyer->id, $bookmarkedUserIds, true) ? 1 : 0,
        );

        return $sorted
            ->pluck('fcm_token')
            ->filter(fn ($token) => is_string($token) && trim($token) !== '')
            ->unique()
            ->values()
            ->all();
    }

    private function fetchOAuthAccessToken(): ?string
    {
        $credentialsPath = trim((string) config('services.fcm.credentials_path', ''));
        if ($credentialsPath === '' || ! is_file($credentialsPath) || ! is_readable($credentialsPath)) {
            Log::info('FCM_CREDENTIALS_PATH belum tersedia; notifikasi FCM dilewati.');

            return null;
        }

        $rawJson = file_get_contents($credentialsPath);
        $credentials = is_string($rawJson) ? json_decode($rawJson, true) : null;
        if (
            ! is_array($credentials)
            || empty($credentials['client_email'])
            || empty($credentials['private_key'])
        ) {
            Log::warning('Format file kredensial FCM tidak valid.');

            return null;
        }

        $clientEmail = (string) $credentials['client_email'];
        $privateKey = (string) $credentials['private_key'];
        $tokenUri = (string) ($credentials['token_uri'] ?? 'https://oauth2.googleapis.com/token');
        $cacheKey = 'sisarasa_fcm_oauth_'.md5($clientEmail);

        $cached = Cache::get($cacheKey);
        if (is_string($cached) && $cached !== '') {
            return $cached;
        }

        $now = time();
        $header = $this->base64UrlEncode((string) json_encode([
            'alg' => 'RS256',
            'typ' => 'JWT',
        ]));
        $claims = $this->base64UrlEncode((string) json_encode([
            'iss' => $clientEmail,
            'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
            'aud' => $tokenUri,
            'iat' => $now,
            'exp' => $now + 3600,
        ]));

        $signingInput = $header.'.'.$claims;
        $signature = '';
        if (! openssl_sign($signingInput, $signature, $privateKey, OPENSSL_ALGO_SHA256)) {
            Log::warning('Gagal menandatangani JWT untuk akses token FCM.');

            return null;
        }

        $response = Http::asForm()
            ->acceptJson()
            ->timeout(10)
            ->post($tokenUri, [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $signingInput.'.'.$this->base64UrlEncode($signature),
            ]);

        if (! $response->successful()) {
            Log::warning('Gagal menukar JWT menjadi akses token FCM.', [
                'status' => $response->status(),
            ]);

            return null;
        }

        $token = $response->json('access_token');
        if (! is_string($token) || $token === '') {
            return null;
        }

        Cache::put($cacheKey, $token, now()->addMinutes(50));

        return $token;
    }

    private function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}
