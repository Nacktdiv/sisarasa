# Roadmap Pengembangan Backend & Frontend SisaRasa

Dokumen ini menjadi panduan eksekusi bertahap untuk **SisaRasa** (`backend/` Laravel 13 + Inertia React dan `frontend/` Expo React Native) dengan memadukan tiga acuan:

1. **Ponytail (Minimal & YAGNI)**: setiap fase hanya membangun potongan kerja paling ringkas yang utuh *end-to-end*, memakai fitur bawaan Laravel/Expo tanpa dependensi atau abstraksi spekulatif.
2. **Software Design Philosophy (Deep Modules)**: kompleksitas bisnis & protokol eksternal disembunyikan di balik modul service yang antarmukanya sederhana dan tahan perubahan.
3. **Sisarasa Stitch**: seluruh UI mobile mengacu pada [DESIGN.md](./DESIGN.md) (*Sisarasa Warm Artisan*) dan katalog layar pada [.agents/skills/sisarasa-stitch/references/screens.md](./.agents/skills/sisarasa-stitch/references/screens.md).

---

## Keputusan Arsitektur & Batasan Ruang Lingkup

### Keputusan Disepakati
- **Autentikasi Mobile (Fase 1)**: Email + Password standar Laravel Sanctum (`users.email`, `users.password`).
- **Mode Pembayaran Dev (Fase 2)**: Jika `MIDTRANS_SERVER_KEY` di `backend/.env` kosong, `MidtransClient` berjalan dalam mode sandbox lokal (*auto-paid*) agar alur Tiket QR dapat langsung diuji.
- **Tanpa SDK Pihak Ketiga Baru**: Integrasi Midtrans, Gemini Vision, WhatsApp Gateway, dan FCM menggunakan `Illuminate\Support\Facades\Http` bawaan Laravel.

### Pemangkasan Scope Mockup Stitch (YAGNI)
Mockup visual Stitch memuat beberapa elemen konseptual yang **tidak ada pada PRD & skema database SisaRasa**, sehingga sengaja dipotong:
- **Dipotong**: Mode **Pesan Antar (Delivery)** dan dompet **SisarasaPay / Top Up** pada layar *Beranda* — sistem fokus penuh pada **Self-Pickup QR** + **Midtrans**.
- **Dipotong**: Opsi **Tunai di Tempat** dan keranjang multi-outlet — sesuai kolom `orders.box_id`, 1 transaksi checkout memesan 1 jenis Surprise Box (`quantity` / 1 paket).

### Peta Deep Modules (`backend/app/Services/` & `frontend/src/services/`)

| Modul | Tanggung Jawab Tersembunyi | Antarmuka Publik Ringkas |
| :--- | :--- | :--- |
| `OrderCheckoutService` | `DB::transaction`, `lockForUpdate()`, hitung kupon, buat `qr_token`, `locked_until`, hadiah poin/CO2e, dan pengembalian stok kedaluwarsa | `reserveBox()`, `markPaid()`, `releaseExpiredOrders()`, `completePickup()` |
| `MidtransClient` | Payload HTTP Snap/QRIS, verifikasi signature SHA-512, fallback sandbox dev | `createPayment()`, `verifySignature()` |
| `QualityClaimService` | Simpan foto lokal, validasi kepemilikan & status order, dispatch job Gemini Vision | `submitClaim()`, `evaluateWithGemini()` |
| `WhatsAppBotService` | Verifikasi webhook secret, parser perintah mitra (`STOK`, `BUKA`, `TUTUP`), kirim pesan pengingat | `handleIncoming()`, `sendStockReminder()` |
| `frontend/src/services/api.ts` | Penyimpanan token `SecureStore`, header Bearer, normalisasi `ApiError` | `login()`, `register()`, `fetchNearbyBoxes()`, `fetchMerchantDetail()`, `createOrder()`, `fetchOrders()`, `submitQualityClaim()` |

---

## Fase 0 — Fondasi & Web Portal (Selesai)

- [x] Infrastruktur Docker Compose (`postgres` PostGIS 16, `redis`, `app`, `nginx`, `queue`, `scheduler`).
- [x] Skema migrasi inti (`users`, `merchants`, `surprise_boxes`, `coupons`, `orders`, `quality_claims`, `bookmarks`, `personal_access_tokens`), 7 Model Eloquent, dan `DatabaseSeeder`.
- [x] Endpoint dasar `GET /api/v1/health` dan `GET /api/v1/boxes/nearby`.
- [x] Web Dashboard Portal (`backend/app/Http/Controllers/Web/PortalController.php`, rute `/`, `/stok`, `/kemitraan`, `/analitik`) bergaya *Sisarasa Warm Artisan* + 9 test PHPUnit lulus.
- [x] Setup Stitch MCP (`DESIGN.md` & `.agents/skills/sisarasa-stitch/`).

---

## Fase 1 — Theme Mobile *Warm Artisan*, Auth Buyer & Katalog Nyata (Selesai)

**Tujuan**: Menghilangkan data statis `PREVIEW_BOXES` dan warna lama `#0F7B53` di `frontend/`, mengaktifkan login Sanctum pembeli, serta menampilkan katalog outlet nyata dari PostgreSQL.

### Checklist Backend (`backend/`)
- [x] Buat `app/Http/Controllers/Api/V1/AuthController.php` (`register` role `buyer`, `login`, `logout`, `me` via Sanctum token).
- [x] Perbarui `app/Http/Controllers/Api/V1/SurpriseBoxController.php`:
  - Tambah filter opsional `halal_status` dan `q` di `nearby`.
  - Tambah komentar desain `shortcut: Haversine PHP untuk <500 merchant, upgrade ke PostGIS ST_DWithin bila skala naik`.
  - Tambah `showMerchant(Merchant $merchant)` untuk detail outlet + daftar `surpriseBoxes` aktif + status `is_bookmarked`.
- [x] Tambah endpoint bookmark toggle (`POST /api/v1/merchants/{merchant}/bookmark`) dan daftarkan route di `routes/api.php`.
- [x] Tambah Feature Test auth, filter nearby, detail merchant, dan bookmark (`tests/Feature/ApiPhase1Test.php`).

### Checklist Frontend (`frontend/`)
- [x] Perbarui `src/constants/theme.ts` dan `app.json` (`splash-screen` & `adaptiveIcon`) ke palet **Sisarasa Warm Artisan** (`#FFF8F5`, `#FFFFFF`, `#FBEBE3`, primary `#7F2C15` / `#9E432A`, secondary `#4F653E`, accent `#E28724`, text `#221A15`, beserta dark mode serasi).
- [x] Perluas `src/services/api.ts` & `src/types/sisarasa.ts` dengan method typed (`login`, `register`, `logout`, `fetchCurrentUser`, `fetchNearbyBoxes`, `fetchMerchantDetail`, `toggleBookmark`).
- [x] Perbarui `src/app/(tabs)/index.tsx` mengacu pada Stitch **Beranda Sisarasa** (`a50fd5750bd34162a40c53fbbe9e29a6`, tanpa *Pesan Antar* & *SisarasaPay*):
  - Ambil GPS lewat `expo-location` (fallback koordinat Kota Kediri `-7.817, 112.011`).
  - Filter radius `1 / 3 / 5 km` dan filter status halal, dengan loading/empty/error state.
- [x] Buat `src/app/merchants/[id].tsx` mengacu pada Stitch **Menu Outlet** (`93c948ebb8f5408891fbee29f3bd39d9`).
- [x] Buat `src/app/login.tsx` untuk masuk/daftar pembeli (plus profil ringkas & logout).

### Verifikasi Fase 1
```bash
docker compose exec app php artisan test
cd frontend && npx tsc --noEmit && npm run lint
```
- Manual: buka Expo (`npx expo start`), login memakai `buyer@sisarasa.id` / `password`, pastikan daftar box menampilkan `Roti Hangat Brawijaya` dari database lokal.

---

## Fase 2 — Reservasi Atomic, Pembayaran Midtrans & Tiket QR Self-Pickup (Selesai)

**Tujuan**: Menutup alur transaksi utama dari Checkout sampai Verifikasi QR di kasir Web Portal `/` dan pembaruan angka di tab Dampak.

### Checklist Backend (`backend/`)
- [x] Buat `app/Services/MidtransClient.php` (`Http::` ke Snap/QRIS + verifikasi SHA-512 + mode auto-paid dev jika `MIDTRANS_SERVER_KEY` kosong).
- [x] Buat `app/Services/OrderCheckoutService.php`:
  - `reserveBox()`: `DB::transaction` + `lockForUpdate()`, validasi kupon, kurangi `stock_available`, buat `Order` dengan `qr_token` unik (`SSR-XXXX`) dan `locked_until` (+15 menit).
  - `markPaid()`: idempoten untuk webhook.
  - `releaseExpiredOrders()`: kembalikan `stock_available` order `unpaid` yang kedaluwarsa.
  - `completePickup()`: pindahkan logika verifikasi pick-up & hadiah (`+25` poin, `+1.25 kg` CO2e, penghematan uang) dari `PortalController::verifyPickup` ke method bersama ini agar tidak terduplikasi.
- [x] Buat `app/Http/Controllers/Api/V1/OrderController.php` (`index`, `store`, `show`) & `WebhookController.php` (`midtrans`).
- [x] Daftarkan jadwal `everyMinute()` di `routes/console.php` untuk `releaseExpiredOrders()`.
- [x] Tambah Feature Test stok terkunci/habis, kupon, webhook idempoten, dan expiry job (`tests/Feature/ApiPhase2Test.php`).

### Checklist Frontend (`frontend/`)
- [x] Buat `src/app/checkout.tsx` mengacu pada Stitch **Checkout** (`07d99992e21748a48bae9ed38c9f7493`): ringkasan outlet & jam pick-up, input kode kupon opsional, panggil `POST /api/v1/orders`, buka URL Snap via `expo-web-browser` (atau langsung ke tiket pada mode auto-paid).
- [x] Perbarui `src/app/(tabs)/orders.tsx` mengacu pada Stitch **Tiket Pengambilan** (`f61a51e383ab4507902359150722dce1`): daftar order nyata, QR code dinamis (`react-native-qrcode-svg`), salin/bagikan token, *Digital Food Safety Timestamp* (`packed_at`, `best_before`), dan tombol *Petunjuk Arah* (`Linking.openURL` ke Google Maps).
- [x] Perbarui `src/app/(tabs)/impact.tsx` agar membaca metrik nyata (`total_co2_saved`, `points_balance`, `total_money_saved`) dari `GET /api/v1/user`.

### Verifikasi Fase 2
```bash
docker compose exec app php artisan test
cd frontend && npx tsc --noEmit && npm run lint
```
- Manual: checkout Surprise Box di mobile -> muncul QR di tab *Tiket QR* -> verifikasi `qr_token` tersebut di kasir Web Portal `http://localhost:8000/` -> pastikan order berstatus *Sudah Diambil* dan poin/CO2e di tab *Dampak* bertambah.

---

## Fase 3 — Klaim Kualitas (Gemini Vision AI), Bot WhatsApp & Notifikasi Radius (Selesai)

**Tujuan**: Menghubungkan integrasi eksternal pada `backend/config/services.php` serta alur klaim kualitas foto.

### Checklist Backend (`backend/`)
- [x] Buat `app/Services/QualityClaimService.php` & `app/Jobs/EvaluateQualityClaimJob.php`: simpan foto ke `Storage`, panggil Gemini Vision API (`config('services.gemini')`), simpan JSON hasil analisis ke `quality_claims.ai_verdict_json`.
- [x] Buat `app/Http/Controllers/Api/V1/QualityClaimController.php` (`POST /api/v1/orders/{order}/claims`, hanya untuk pemilik order berstatus `picked_up`, maksimal 1 klaim per order).
- [x] Buat `app/Services/WhatsAppBotService.php` & `app/Http/Controllers/Api/V1/WhatsAppWebhookController.php` (`POST /api/v1/webhooks/whatsapp` dengan validasi `WHATSAPP_WEBHOOK_SECRET` untuk perintah `STOK <angka>`, `BUKA`, `TUTUP`).
- [x] Tambah scheduler pengingat stok harian pukul `19:30` (`Asia/Jakarta`) di `routes/console.php`, serta `app/Jobs/NotifyNearbyBuyersJob.php` untuk notifikasi FCM saat stok dibuka (skip aman bila `FCM_PROJECT_ID` kosong).
- [x] Tambah Feature Test memakai `Http::fake()`, `Queue::fake()`, dan `UploadedFile::fake()->image(...)`.

### Checklist Frontend (`frontend/`)
- [x] Buat desain referensi layar klaim di Stitch (`DEVICE_TYPE: MOBILE`, `designSystem: "assets/d49673a18f014aefae9014feb4625b88"`).
- [x] Buat `src/app/orders/[id]/claim.tsx` memakai `expo-camera` (pengambilan foto langsung, tanpa galeri) + koordinat `expo-location`, kirim `multipart/form-data` ke `/api/v1/orders/{id}/claims`.

### Verifikasi Fase 3
```bash
docker compose exec app php artisan test
cd frontend && npx tsc --noEmit && npm run lint
```
- Manual: ajukan klaim kualitas di mobile pada order yang sudah diambil, lalu cek `/analitik` di Web Portal menampilkan hasil evaluasi AI dan tombol *Setujui Refund* / *Tolak*.

---

## Fase 4 — Keamanan Produksi, Auth Portal Web & Hardening (Selesai)

**Tujuan**: Menutup celah akses, memisahkan hak akses mitra vs admin di Web Portal, dan menyiapkan deploy produksi.

### Checklist Backend (`backend/`)
- [x] Buat `app/Http/Controllers/Web/AuthController.php` & `resources/js/Pages/Login.tsx` (login session standar Laravel tanpa starter kit berat) untuk memproteksi `/`, `/stok`, `/kemitraan`, `/analitik`.
- [x] Terapkan scoping role: `merchant` hanya melihat/mengubah outlet dan paket miliknya; `admin` mengakses `/kemitraan` dan `/analitik`.
- [x] Tambah rate limiting (`throttle`) pada endpoint auth, checkout, dan webhook, serta fitur unggah dokumen sertifikat halal (`halal_cert_document_path`).
- [x] Evaluasi upgrade query jarak di `SurpriseBoxController` ke PostGIS `ST_DWithin` bila data mitra bertambah besar.

### Checklist Frontend (`frontend/`)
- [x] Konfigurasi deep linking `sisarasa://` di `_layout.tsx` untuk callback pembayaran Midtrans.
- [x] Lengkapi retry jaringan, state offline, dan uji build static/preview (`npx expo export --platform web`).

### Verifikasi Fase 4
```bash
docker compose exec app php artisan test
cd backend && npm run typecheck && npm run build
cd frontend && npx tsc --noEmit && npm run lint
```
- Manual: uji login Web Portal sebagai `mitra@sisarasa.id` vs `admin@sisarasa.id` dan pastikan role `buyer` tidak dapat mengakses portal web maupun data mitra lain.


---

## Git Workflow Tree & Aturan Commit Pengembangan Selanjutnya

Aturan lengkap tersimpan di [AGENTS.md](./AGENTS.md) dan catatan rilis di [CHANGELOG.md](./CHANGELOG.md). Setiap fase berikutnya dikerjakan pada branch singkat dari `main` dengan urutan *atomic commits*:

```text
main (v0.1.0, selalu deployable)
 ├── feature/fase-2-checkout-qr
 │     ├── 1. feat(api): add MidtransClient and OrderCheckoutService
 │     ├── 2. feat(api): add OrderController, midtrans webhook, and expiry schedule
 │     ├── 3. refactor(backend-portal): reuse OrderCheckoutService for cashier pickup
 │     ├── 4. test(backend): add atomic checkout, coupon, and webhook feature tests
 │     ├── 5. feat(mobile): add checkout screen and live QR ticket integration
 │     └── 6. docs(workflow): update ROADMAP.md Fase 2 and CHANGELOG.md
 ├── feature/fase-3-claims-wa-bot
 │     ├── 1. feat(api): add QualityClaimService and Gemini Vision queue job
 │     ├── 2. feat(api): add WhatsAppBotService, stock webhook, and 19:30 reminder
 │     ├── 3. test(backend): add fake HTTP and queue tests for claims and bot
 │     ├── 4. feat(mobile): add live camera quality claim screen
 │     └── 5. docs(workflow): update ROADMAP.md Fase 3 and CHANGELOG.md
 └── feature/fase-4-portal-hardening
       ├── 1. feat(backend-portal): add session auth and merchant/admin role scoping
       ├── 2. chore(api): add rate limiting and PostGIS ST_DWithin upgrade
       ├── 3. test(backend): add role authorization and throttle tests
       ├── 4. feat(mobile): add deep linking and offline retry handling
       └── 5. docs(workflow): mark Fase 4 complete and tag v0.2.0 in CHANGELOG.md
```
