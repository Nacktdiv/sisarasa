<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Api\V1\FeedbackReportResource;
use App\Models\FeedbackReport;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Validation\Rule;

final class FeedbackReportController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        /** @var User $user */
        $user = $request->user();

        $reports = FeedbackReport::query()
            ->where('user_id', $user->id)
            ->latest('id')
            ->limit(30)
            ->get();

        return FeedbackReportResource::collection($reports);
    }

    public function store(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'category' => ['required', Rule::in(FeedbackReport::VALID_CATEGORIES)],
            'subject' => ['required', 'string', 'min:4', 'max:140'],
            'message' => ['required', 'string', 'min:10', 'max:2000'],
            'order_id' => ['nullable', 'integer', 'exists:orders,id'],
        ]);

        if (isset($validated['order_id'])) {
            $order = Order::query()->with('surpriseBox.merchant')->findOrFail((int) $validated['order_id']);
            $ownsOrder = (int) $order->user_id === (int) $user->id
                || (int) $order->driver_id === (int) $user->id
                || (int) ($order->surpriseBox?->merchant?->user_id ?? 0) === (int) $user->id;

            if (! $ownsOrder) {
                abort(403, 'Anda tidak terkait dengan pesanan tersebut.');
            }
        }

        $report = FeedbackReport::create([
            'user_id' => $user->id,
            'reporter_role' => $user->role,
            'category' => $validated['category'],
            'subject' => trim($validated['subject']),
            'message' => trim($validated['message']),
            'order_id' => $validated['order_id'] ?? null,
            'status' => 'open',
        ]);

        return (new FeedbackReportResource($report))
            ->response()
            ->setStatusCode(201);
    }
}
