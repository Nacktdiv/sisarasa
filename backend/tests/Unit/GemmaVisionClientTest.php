<?php

declare(strict_types=1);

namespace Tests\Unit;

use App\Services\GemmaVisionClient;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GemmaVisionClientTest extends TestCase
{
    public function test_analyze_image_uses_gemma4_26b_without_json_mode_flags(): void
    {
        config([
            'services.gemini.api_key' => 'test-key',
            'services.gemini.model' => 'gemma-4-26b-a4b-it',
        ]);

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => "<SISARASA_OUTPUT>\n{\"quality_score\": 88, \"edibility_status\": \"edible\", \"summary\": \"Roti terlihat segar.\"}\n</SISARASA_OUTPUT>",
                        ]],
                    ],
                ]],
            ], 200),
        ]);

        $client = new GemmaVisionClient();
        $result = $client->analyzeImage('img-bytes', 'image/jpeg', 'Audit gambar', [
            'quality_score',
            'edibility_status',
            'summary',
        ]);

        Http::assertSent(function ($request): bool {
            $genConfig = $request['generationConfig'] ?? [];

            return str_contains($request->url(), 'gemma-4-26b-a4b-it:generateContent')
                && ! array_key_exists('responseMimeType', $genConfig)
                && ! array_key_exists('responseSchema', $genConfig)
                && ! array_key_exists('systemInstruction', $request->data())
                && str_contains((string) ($request['contents'][0]['parts'][0]['text'] ?? ''), '<SISARASA_OUTPUT>');
        });

        $this->assertSame('gemma-4-26b-a4b-it', $result['model']);
        $this->assertSame(88, $result['data']['quality_score'] ?? null);
        $this->assertSame('edible', $result['data']['edibility_status'] ?? null);
    }

    public function test_parse_structured_response_handles_fenced_noisy_trailing_commas_and_key_value_fallback(): void
    {
        $client = new GemmaVisionClient();

        // Markdown fence + trailing comma + surrounding chatter
        $noisy = "Berikut hasil analisisnya:\n```json\n{\n  \"quality_score\": 42,\n  \"edibility_status\": \"inedible_compost_feed\",\n}\n```\nSemoga membantu.";
        $parsedNoisy = $client->parseStructuredResponse($noisy, ['quality_score', 'edibility_status']);
        $this->assertSame(42, $parsedNoisy['quality_score'] ?? null);
        $this->assertSame('inedible_compost_feed', $parsedNoisy['edibility_status'] ?? null);

        // Plain key-value fallback when model refuses JSON braces
        $plainText = "condition: spoiled\nrecommendation: approve_refund\nconfidence: 0.91\nsummary: Terlihat jamur hijau";
        $parsedKv = $client->parseStructuredResponse($plainText, ['condition', 'recommendation', 'confidence', 'summary']);
        $this->assertSame('spoiled', $parsedKv['condition'] ?? null);
        $this->assertSame('approve_refund', $parsedKv['recommendation'] ?? null);
        $this->assertSame(0.91, $parsedKv['confidence'] ?? null);
        $this->assertSame('Terlihat jamur hijau', $parsedKv['summary'] ?? null);
    }
}
