<?php

declare(strict_types=1);

namespace App\Http\Controllers\Web;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Manages standard Laravel session authentication for SisaRasa Web Portal (merchant and admin).
 */
class AuthController extends Controller
{
    private const ALLOWED_ROLES = ['merchant', 'admin'];

    public function showLogin(Request $request): Response|RedirectResponse
    {
        $user = $request->user();
        if ($user) {
            if (in_array($user->role, self::ALLOWED_ROLES, true)) {
                return redirect()->route($this->portalHomeRoute($user->role));
            }

            $this->terminateSession($request);
        }

        return Inertia::render('Login');
    }

    public function login(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['sometimes', 'boolean'],
        ], [
            'email.required' => 'Masukkan alamat email akun portal Anda.',
            'email.email' => 'Format alamat email tidak valid.',
            'password.required' => 'Masukkan kata sandi akun portal Anda.',
        ]);

        $attempted = Auth::attempt([
            'email' => trim(mb_strtolower($validated['email'])),
            'password' => $validated['password'],
        ], $request->boolean('remember'));

        if (! $attempted) {
            throw ValidationException::withMessages([
                'email' => 'Email atau kata sandi tidak sesuai.',
            ]);
        }

        $user = Auth::user();
        if (! $user || ! in_array($user->role, self::ALLOWED_ROLES, true)) {
            $this->terminateSession($request);

            throw ValidationException::withMessages([
                'email' => 'Akun pembeli (Food Hero) hanya digunakan di aplikasi mobile SisaRasa.',
            ]);
        }

        $request->session()->regenerate();

        return redirect()->intended(route($this->portalHomeRoute($user->role)));
    }

    private function portalHomeRoute(string $role): string
    {
        return $role === 'admin' ? 'merchants.index' : 'dashboard';
    }

    public function logout(Request $request): RedirectResponse
    {
        $this->terminateSession($request);

        return redirect()
            ->route('login')
            ->with('success', 'Anda telah keluar dari Portal SisaRasa.');
    }

    private function terminateSession(Request $request): void
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
    }
}
