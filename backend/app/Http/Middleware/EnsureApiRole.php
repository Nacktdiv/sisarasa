<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restricts Sanctum API routes to authenticated users matching allowed roles.
 */
final class EnsureApiRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (! $user) {
            return response()->json([
                'message' => 'Autentikasi diperlukan.',
            ], 401);
        }

        if ($roles !== [] && ! in_array($user->role, $roles, true)) {
            return response()->json([
                'message' => 'Anda tidak memiliki izin peran untuk mengakses endpoint ini.',
            ], 403);
        }

        return $next($request);
    }
}
