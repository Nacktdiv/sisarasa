<?php

declare(strict_types=1);

namespace App\Services;

use App\Jobs\NotifyNearbyBuyersJob;
use App\Models\Merchant;
use App\Models\SurpriseBox;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Verifies WhatsApp webhook calls, processes partner commands (STOK, BUKA, TUTUP),
 * and sends daily 19:30 WIB stock reminders via the configured HTTP gateway.
 */
final class WhatsAppBotService
{
    private const MAX_DAILY_STOCK = 500;

    public function verifyWebhookSecret(string $providedSecret): bool
    {
        $expected = trim((string) config('services.whatsapp.webhook_secret', ''));
        if ($expected === '' || $providedSecret === '') {
            return false;
        }

        return hash_equals($expected, $providedSecret);
    }

    /**
     * @return array{matched: bool, command: string, reply: string, merchant_id: int|null, stock_available: int|null, is_active: bool|null}
     */
    public function handleIncoming(string $from, string $message): array
    {
        $merchant = $this->findMerchantByPhone($from);
        if (! $merchant) {
            return [
                'matched' => false,
                'command' => 'unknown_merchant',
                'reply' => 'Nomor WhatsApp belum terdaftar pada mitra SisaRasa.',
                'merchant_id' => null,
                'stock_available' => null,
                'is_active' => null,
            ];
        }

        $cleanMessage = trim($message);
        $result = match (true) {
            (bool) preg_match('/^STOK\s+(-?\d+)$/i', $cleanMessage, $matches) => $this->applyStockCommand($merchant, (int) $matches[1]),
            (bool) preg_match('/^BUKA$/i', $cleanMessage) => $this->applyOpenCommand($merchant),
            (bool) preg_match('/^TUTUP$/i', $cleanMessage) => $this->applyCloseCommand($merchant),
            default => [
                'command' => 'unrecognized',
                'reply' => 'Perintah tidak dikenali. Gunakan: STOK <angka>, BUKA, atau TUTUP.',
                'stock_available' => null,
                'is_active' => $merchant->is_active,
            ],
        };

        $this->sendMessage($merchant->whatsapp_number ?? $from, $result['reply']);

        return [
            'matched' => true,
            'command' => $result['command'],
            'reply' => $result['reply'],
            'merchant_id' => $merchant->id,
            'stock_available' => $result['stock_available'],
            'is_active' => $result['is_active'],
        ];
    }

    public function sendStockReminder(): int
    {
        $gatewayUrl = trim((string) config('services.whatsapp.gateway_url', ''));
        if ($gatewayUrl === '') {
            return 0;
        }

        $merchants = Merchant::query()
            ->with(['surpriseBoxes' => fn ($query) => $query->orderByDesc('is_active')->orderByDesc('id')])
            ->where('is_active', true)
            ->whereNotNull('whatsapp_number')
            ->where('whatsapp_number', '!=', '')
            ->get();

        $sent = 0;
        foreach ($merchants as $merchant) {
            $primaryBox = $merchant->surpriseBoxes->first();
            $currentStock = $primaryBox ? $primaryBox->stock_available : 0;

            $text = "Halo {$merchant->store_name}, sudah pukul 19:30 WIB. "
                ."Stok Surprise Box tercatat {$currentStock} paket. "
                .'Balas pesan ini dengan "STOK <jumlah>", "BUKA", atau "TUTUP" untuk memperbarui katalog hari ini.';

            if ($this->sendMessage((string) $merchant->whatsapp_number, $text)) {
                $sent++;
            }
        }

        return $sent;
    }

    public function sendMessage(string $to, string $text): bool
    {
        $gatewayUrl = trim((string) config('services.whatsapp.gateway_url', ''));
        if ($gatewayUrl === '') {
            return false;
        }

        $request = Http::acceptJson()->timeout(10);
        $token = trim((string) config('services.whatsapp.token', ''));
        if ($token !== '') {
            $request = $request->withToken($token);
        }

        $response = $request->post($gatewayUrl, [
            'to' => $this->normalizePhone($to),
            'message' => $text,
        ]);

        if (! $response->successful()) {
            Log::warning('Gagal mengirim pesan WhatsApp melalui gateway.', [
                'to' => $this->normalizePhone($to),
                'status' => $response->status(),
            ]);

            return false;
        }

        return true;
    }

    /**
     * @return array{command: string, reply: string, stock_available: int|null, is_active: bool}
     */
    private function applyStockCommand(Merchant $merchant, int $requestedStock): array
    {
        if ($requestedStock < 0 || $requestedStock > self::MAX_DAILY_STOCK) {
            return [
                'command' => 'stok_invalid',
                'reply' => 'Jumlah stok harus di antara 0 sampai '.self::MAX_DAILY_STOCK.' box.',
                'stock_available' => null,
                'is_active' => $merchant->is_active,
            ];
        }

        $box = DB::transaction(function () use ($merchant, $requestedStock): ?SurpriseBox {
            $targetBox = SurpriseBox::query()
                ->where('merchant_id', $merchant->id)
                ->orderByDesc('is_active')
                ->orderByDesc('id')
                ->lockForUpdate()
                ->first();

            if (! $targetBox) {
                return null;
            }

            $targetBox->update([
                'stock_available' => $requestedStock,
                'is_active' => $requestedStock > 0,
            ]);

            return $targetBox->fresh();
        });

        if (! $box) {
            return [
                'command' => 'stok_no_box',
                'reply' => "Outlet {$merchant->store_name} belum memiliki paket Surprise Box. Tambahkan dulu di portal /stok.",
                'stock_available' => null,
                'is_active' => $merchant->is_active,
            ];
        }

        if ($requestedStock > 0 && $merchant->is_active) {
            NotifyNearbyBuyersJob::dispatch($merchant->id, $box->id);
        }

        $reply = $requestedStock > 0
            ? "Stok {$box->title} ({$merchant->store_name}) diperbarui menjadi {$requestedStock} box."
            : "Stok {$box->title} ({$merchant->store_name}) diset ke 0 dan dinonaktifkan sementara.";

        return [
            'command' => 'stok',
            'reply' => $reply,
            'stock_available' => $box->stock_available,
            'is_active' => $merchant->is_active,
        ];
    }

    /**
     * @return array{command: string, reply: string, stock_available: int|null, is_active: bool}
     */
    private function applyOpenCommand(Merchant $merchant): array
    {
        $merchant->update(['is_active' => true]);

        $openBox = SurpriseBox::query()
            ->where('merchant_id', $merchant->id)
            ->where('is_active', true)
            ->where('stock_available', '>', 0)
            ->latest('id')
            ->first();

        if ($openBox) {
            NotifyNearbyBuyersJob::dispatch($merchant->id, $openBox->id);
        }

        return [
            'command' => 'buka',
            'reply' => "Outlet {$merchant->store_name} kini BUKA dan siap menerima reservasi.",
            'stock_available' => $openBox?->stock_available,
            'is_active' => true,
        ];
    }

    /**
     * @return array{command: string, reply: string, stock_available: int|null, is_active: bool}
     */
    private function applyCloseCommand(Merchant $merchant): array
    {
        $merchant->update(['is_active' => false]);

        return [
            'command' => 'tutup',
            'reply' => "Outlet {$merchant->store_name} kini berstatus TUTUP sementara.",
            'stock_available' => null,
            'is_active' => false,
        ];
    }

    private function findMerchantByPhone(string $rawPhone): ?Merchant
    {
        $normalized = $this->normalizePhone($rawPhone);
        if ($normalized === '') {
            return null;
        }

        $candidates = [$normalized, '+'.$normalized];
        if (str_starts_with($normalized, '62')) {
            $candidates[] = '0'.substr($normalized, 2);
        }

        return Merchant::query()
            ->whereIn('whatsapp_number', array_values(array_unique($candidates)))
            ->first();
    }

    private function normalizePhone(string $rawPhone): string
    {
        $withoutJid = explode('@', trim($rawPhone))[0];
        $digits = preg_replace('/\D+/', '', $withoutJid) ?? '';

        if (str_starts_with($digits, '0')) {
            return '62'.substr($digits, 1);
        }

        return $digits;
    }
}
