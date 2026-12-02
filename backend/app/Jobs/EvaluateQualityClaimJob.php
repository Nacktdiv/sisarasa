<?php

declare(strict_types=1);

namespace App\Jobs;

use App\Models\QualityClaim;
use App\Services\QualityClaimService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

/**
 * Evaluates a submitted quality claim asynchronously via Gemini Vision.
 */
final class EvaluateQualityClaimJob implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return [10, 30];
    }

    public function __construct(
        public readonly int $claimId,
        public readonly ?string $buyerNotes = null,
    ) {}

    public function handle(QualityClaimService $claims): void
    {
        $claim = QualityClaim::query()
            ->with(['order.surpriseBox.merchant'])
            ->find($this->claimId);

        if (! $claim) {
            return;
        }

        $claims->evaluateWithGemini($claim, $this->buyerNotes);
    }

    public function failed(\Throwable $exception): void
    {
        Log::warning('Evaluasi Gemini Vision gagal setelah percobaan ulang.', [
            'claim_id' => $this->claimId,
            'error' => $exception->getMessage(),
        ]);

        QualityClaim::whereKey($this->claimId)->update([
            'ai_verdict_json' => [
                'status' => 'error',
                'source' => 'fallback',
                'condition' => 'unclear',
                'recommendation' => 'manual_review',
                'confidence' => 0.0,
                'summary' => 'Evaluasi AI otomatis gagal sementara; klaim menunggu review manual admin.',
            ],
        ]);
    }
}
