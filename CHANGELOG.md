# Changelog

Semua perubahan signifikan pada project **SisaRasa** dicatat di file ini berdasarkan prinsip Keep a Changelog dan Semantic Versioning (`MAJOR.MINOR.PATCH`).

## [Unreleased]

## [0.2.0] - 2026-12-02

### Added
- Hardening keamanan, auth Web Portal, dan skalabilitas Fase 4:
  - Autentikasi session Web Portal (`Web\AuthController`, `Login.tsx`, middleware `EnsurePortalRole`) yang memproteksi `/`, `/stok`, `/kemitraan`, `/analitik`, memblokir role `buyer` (`403`), serta mengisolasi data & mutasi `merchant` hanya untuk outlet miliknya.
  - Fitur unggah & penggantian dokumen sertifikat halal (`halal_cert_document_path`) pada `/kemitraan/{merchant}/halal` dan `MerchantVerification.tsx`.
  - Rate limiting terpusat di `AppServiceProvider` (`throttle:auth` 10/mnt, `throttle:checkout` 20/mnt, `throttle:webhooks` 60/mnt) dan upgrade query radius `SurpriseBoxController::nearby` ke PostGIS `ST_DWithin` (dengan indeks GIST geografis PostgreSQL + fallback Haversine untuk SQLite test).
  - Deep linking `sisarasa://` pada `_layout.tsx` & `checkout.tsx` (`openAuthSessionAsync`) untuk callback pembayaran Midtrans, serta timeout 12 detik, retry otomatis request `GET`, dan `OfflineBanner` pada layar mobile.
- Alur klaim kualitas, bot WhatsApp & notifikasi radius Fase 3:
  - `QualityClaimService`, `EvaluateQualityClaimJob`, `QualityClaimResource`, dan endpoint `POST /api/v1/orders/{order}/claims` (simpan foto bukti ke `Storage`, evaluasi Gemini Vision AI JSON schema dengan fallback manual bila `GEMINI_API_KEY` kosong).
  - `WhatsAppBotService`, `WhatsAppWebhookController` (`POST /api/v1/webhooks/whatsapp` berproteksi `X-Webhook-Secret` untuk perintah `STOK <angka>`, `BUKA`, `TUTUP`), jadwal pengingat harian `19:30 WIB` (`whatsapp:send-stock-reminders`), dan `NotifyNearbyBuyersJob` via FCM HTTP v1 (OAuth2 JWT tanpa SDK eksternal).
  - Layar mobile `orders/[id]/claim.tsx` (kamera langsung `expo-camera` tanpa unggah galeri, koordinat `expo-location`, upload `multipart/form-data`) serta integrasi status & tombol klaim pada `orders.tsx`.
  - Pratinjau foto bukti klaim pada halaman Web Portal `/analitik` (`AnalyticsAndClaims.tsx`).
- Alur transaksi inti Fase 2 (*Checkout*, Pembayaran & Tiket QR *Self-Pickup*):
  - `MidtransClient` & `OrderCheckoutService` (`reserveBox` dengan row locking atomik, validasi kupon `fixed`/`percent`, mode dev *auto-paid* saat `MIDTRANS_SERVER_KEY` kosong, webhook SHA-512 idempoten, dan pembersihan reservasi kedaluwarsa tiap menit via `orders:release-expired`).
  - Endpoint `GET /api/v1/orders`, `POST /api/v1/orders`, `GET /api/v1/orders/{order}`, dan `POST /api/v1/webhooks/midtrans`.
  - Layar mobile `checkout.tsx`, daftar Tiket QR dinamis (`orders.tsx`) dengan *Digital Food Safety Timestamp* dan tombol Petunjuk Arah Google Maps, serta sinkronisasi metrik nyata di `impact.tsx`.

### Changed
- `PortalController::verifyPickup` di Web Portal kini memakai `OrderCheckoutService::completePickup` agar verifikasi kasir web dan aturan hadiah Food Hero (`+25` poin, `+1.25 kg` CO2e) terpusat di satu modul.

## [0.1.0] - 2026-12-02

### Added
- Fondasi Docker Compose (`postgres` PostGIS 16, `redis`, `app` PHP 8.3 FPM, `nginx`, `queue`, `scheduler`), migrasi database inti, 7 Model Eloquent, dan `DatabaseSeeder`.
- Web Portal Mitra & Admin (`backend/`) bergaya *Sisarasa Warm Artisan* dengan halaman Ringkasan Toko (`/`), Kelola Stok Surplus (`/stok`), Verifikasi Mitra & Halal (`/kemitraan`), serta Analitik, Ekspor CSV, dan Review Klaim Kualitas (`/analitik`).
- API v1 Fase 1 (`POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/user`, filter `halal_status` & `q` di `GET /api/v1/boxes/nearby`, `GET /api/v1/merchants/{merchant}`, dan `POST /api/v1/merchants/{merchant}/bookmark`).
- Aplikasi Mobile Food Hero (`frontend/`) bertema Light/Dark *Sisarasa Warm Artisan* dengan Beranda pencarian GPS (`expo-location`) + filter radius/halal, layar Detail Outlet & Bookmark, serta layar Masuk/Daftar pembeli.
- Dokumentasi desain & workflow (`DESIGN.md`, `ROADMAP.md`, `AGENTS.md`, dan workspace skill `.agents/skills/sisarasa-stitch/`).
