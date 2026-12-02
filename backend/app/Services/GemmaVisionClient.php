<?php

declare(strict_types=1);

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;

/**
 * Encapsulates Google Gemini REST calls for Gemma 4 26B vision analysis without JSON-mode flags.
 * Enforces strict delimited output via prompt instructions and parses responses manually.
 */
final class GemmaVisionClient
{
    private const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
    private const DEFAULT_MODEL = 'gemma-4-26b-a4b-it';
    private const OPEN_TAG = '<SISARASA_OUTPUT>';
    private const CLOSE_TAG = '</SISARASA_OUTPUT>';

    public function isConfigured(): bool
    {
        return trim((string) config('services.gemini.api_key', '')) !== '';
    }

    public function modelName(): string
    {
        $model = trim((string) config('services.gemini.model', self::DEFAULT_MODEL));

        return $model !== '' ? $model : self::DEFAULT_MODEL;
    }

    /**
     * Sends an image and prompt to Gemma 4 26B, then manually parses the strict structured output.
     *
     * @param  list<string>  $expectedKeys
     * @return array{model: string, raw_text: string, data: array<string, mixed>}
     */
    public function analyzeImage(
        string $imageBytes,
        string $mimeType,
        string $instructionPrompt,
        array $expectedKeys = [],
        int $timeoutSeconds = 55,
    ): array {
        $apiKey = trim((string) config('services.gemini.api_key', ''));
        if ($apiKey === '') {
            throw new \RuntimeException('GEMINI_API_KEY belum dikonfigurasi.');
        }

        $model = $this->modelName();
        $generationConfig = [
            'temperature' => 0.1,
            'maxOutputTokens' => 700,
        ];

        // Limit reasoning tokens on Gemma 4 / Gemini 3+ so image evaluation responds within web/queue timeouts.
        if (str_starts_with($model, 'gemma-4') || str_starts_with($model, 'gemini-3') || str_starts_with($model, 'gemini-4')) {
            $generationConfig['thinkingConfig'] = ['thinkingLevel' => 'MINIMAL'];
        }

        // Gemma 4 models reject responseMimeType/responseSchema and systemInstruction on some endpoints;
        // keep all strict formatting rules inside the user prompt and parse manually.
        $response = Http::withHeaders([
            'x-goog-api-key' => $apiKey,
        ])
            ->acceptJson()
            ->connectTimeout(10)
            ->timeout($timeoutSeconds)
            ->retry(
                3,
                300,
                static function (\Throwable $exception): bool {
                    if ($exception instanceof ConnectionException) {
                        return true;
                    }

                    return $exception instanceof RequestException
                        && in_array($exception->response->status(), [429, 503], true);
                },
                throw: false,
            )
            ->post(self::API_BASE."/{$model}:generateContent", [
                'contents' => [[
                    'parts' => [
                        ['text' => $this->wrapStrictPrompt($instructionPrompt, $expectedKeys)],
                        [
                            'inlineData' => [
                                'mimeType' => $mimeType,
                                'data' => base64_encode($imageBytes),
                            ],
                        ],
                    ],
                ]],
                'generationConfig' => $generationConfig,
            ]);

        if (! $response->successful()) {
            throw new \RuntimeException("Gemma Vision API gagal (HTTP {$response->status()}).");
        }

        $rawText = $this->extractCandidateText($response->json('candidates.0.content.parts', []));

        return [
            'model' => $model,
            'raw_text' => $rawText,
            'data' => $this->parseStructuredResponse($rawText, $expectedKeys),
        ];
    }

    /**
     * Parses Gemma plain-text output across strict tag, balanced JSON object, and key-value fallback.
     *
     * @param  list<string>  $expectedKeys
     * @return array<string, mixed>
     */
    public function parseStructuredResponse(string $rawText, array $expectedKeys = []): array
    {
        $candidate = $this->extractTaggedBlock($rawText);
        $candidate = $this->stripMarkdownFences($candidate);

        $jsonSlice = $this->extractFirstJsonObject($candidate);
        if ($jsonSlice !== null) {
            $decoded = $this->decodeLenientJson($jsonSlice);
            if ($decoded !== []) {
                return $decoded;
            }
        }

        return $this->parseKeyValueFallback($candidate, $expectedKeys);
    }

    /**
     * @param  list<string>  $expectedKeys
     */
    private function wrapStrictPrompt(string $instructionPrompt, array $expectedKeys): string
    {
        $keysLine = $expectedKeys !== []
            ? 'Key JSON wajib persis: '.implode(', ', $expectedKeys).'.'
            : 'Gunakan key JSON bahasa Inggris lowercase sesuai instruksi.';

        return trim($instructionPrompt)."\n\n"
            ."ATURAN OUTPUT STRICT (WAJIB DIPATUHI):\n"
            .'1. Keluarkan HANYA satu objek JSON datar valid di antara tag '.self::OPEN_TAG.' dan '.self::CLOSE_TAG.".\n"
            ."2. Jangan tulis kata pengantar, catatan tambahan, atau blok markdown ``` di dalam maupun di luar tag.\n"
            ."3. {$keysLine}\n"
            ."4. Gunakan tanda kutip ganda standar untuk semua key dan nilai string.";
    }

    /**
     * @param  mixed  $parts
     */
    private function extractCandidateText(mixed $parts): string
    {
        if (! is_array($parts)) {
            return '';
        }

        $finalTexts = [];
        $allTexts = [];

        foreach ($parts as $part) {
            if (! is_array($part) || ! isset($part['text']) || ! is_string($part['text'])) {
                continue;
            }

            $allTexts[] = $part['text'];
            if (empty($part['thought'])) {
                $finalTexts[] = $part['text'];
            }
        }

        $selected = $finalTexts !== [] ? $finalTexts : $allTexts;

        return trim(implode("\n", $selected));
    }

    private function extractTaggedBlock(string $text): string
    {
        $pattern = '/'.preg_quote(self::OPEN_TAG, '/').'\s*(.*?)\s*'.preg_quote(self::CLOSE_TAG, '/').'/is';
        if (preg_match_all($pattern, $text, $matches) >= 1 && ! empty($matches[1])) {
            foreach (array_reverse($matches[1]) as $candidate) {
                $trimmed = trim($candidate);
                if (str_contains($trimmed, '{')) {
                    return $trimmed;
                }
            }

            return trim((string) end($matches[1]));
        }

        $openPos = strripos($text, self::OPEN_TAG);
        if ($openPos !== false) {
            return trim(substr($text, $openPos + strlen(self::OPEN_TAG)));
        }

        return trim($text);
    }

    private function stripMarkdownFences(string $text): string
    {
        $cleaned = trim($text);
        if (preg_match('/^```(?:json|JSON)?\s*(.*?)\s*```$/s', $cleaned, $matches) === 1) {
            return trim($matches[1]);
        }

        return $cleaned;
    }

    private function extractFirstJsonObject(string $text): ?string
    {
        $start = strpos($text, '{');
        if ($start === false) {
            return null;
        }

        $depth = 0;
        $inString = false;
        $escaped = false;
        $length = strlen($text);

        for ($i = $start; $i < $length; $i++) {
            $ch = $text[$i];

            if ($inString) {
                if ($escaped) {
                    $escaped = false;
                } elseif ($ch === '\\') {
                    $escaped = true;
                } elseif ($ch === '"') {
                    $inString = false;
                }

                continue;
            }

            if ($ch === '"') {
                $inString = true;
            } elseif ($ch === '{') {
                $depth++;
            } elseif ($ch === '}') {
                $depth--;
                if ($depth === 0) {
                    return substr($text, $start, $i - $start + 1);
                }
            }
        }

        return null;
    }

    /**
     * @return array<string, mixed>
     */
    private function decodeLenientJson(string $jsonSlice): array
    {
        $decoded = json_decode($jsonSlice, true);
        if (is_array($decoded)) {
            return $decoded;
        }

        $repaired = preg_replace('/,\s*([}\]])/', '$1', $jsonSlice);
        if (is_string($repaired)) {
            $decoded = json_decode($repaired, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }

        return [];
    }

    /**
     * @param  list<string>  $expectedKeys
     * @return array<string, mixed>
     */
    private function parseKeyValueFallback(string $text, array $expectedKeys): array
    {
        if ($text === '') {
            return [];
        }

        $result = [];
        $lines = preg_split('/\r\n|\r|\n/', $text) ?: [];

        foreach ($lines as $line) {
            if (preg_match('/^\s*[-*]?\s*[*`"]?([a-zA-Z0-9_]+)[*`"]?\s*[:=]\s*(.+?)\s*,?\s*$/', $line, $m) !== 1) {
                continue;
            }

            $key = $m[1];
            if ($expectedKeys !== [] && ! in_array($key, $expectedKeys, true)) {
                continue;
            }

            $result[$key] = $this->coerceScalar($m[2]);
        }

        return $result;
    }

    private function coerceScalar(string $raw): mixed
    {
        $trimmed = trim($raw);
        if (
            (str_starts_with($trimmed, '"') && str_ends_with($trimmed, '"'))
            || (str_starts_with($trimmed, "'") && str_ends_with($trimmed, "'"))
        ) {
            $trimmed = substr($trimmed, 1, -1);
        }

        $lower = strtolower($trimmed);
        if ($lower === 'true') {
            return true;
        }
        if ($lower === 'false') {
            return false;
        }
        if (preg_match('/^-?\d+$/', $trimmed) === 1) {
            return (int) $trimmed;
        }
        if (preg_match('/^-?\d+\.\d+$/', $trimmed) === 1) {
            return (float) $trimmed;
        }

        return $trimmed;
    }
}
