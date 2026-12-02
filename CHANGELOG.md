# Changelog

Semua perubahan signifikan pada project **SisaRasa** dicatat di file ini berdasarkan prinsip Keep a Changelog dan Semantic Versioning (`MAJOR.MINOR.PATCH`).

## [Unreleased]

## [0.3.2] - 2026-12-02

### Fixed
- **Gemma 4 26B Parser, Thinking Latency & Retry (`backend/app/Services/GemmaVisionClient.php`)**:
  - Memfilter part `thought: true` pada `extractCandidateText()` dan mengambil blok `<SISARASA_OUTPUT>...</SISARASA_OUTPUT>` terakhir pada `extractTaggedBlock()` agar kutipan tag di chain-of-thought tidak menutupi JSON hasil akhir.
  - Menambahkan `thinkingConfig.thinkingLevel = 'MINIMAL'` untuk keluarga model `gemma-4` / `gemini-3` / `gemini-4`, menaikkan timeout default ke `55` detik (`QualityClaimService` & `BoxSampleVerificationService`), serta retry otomatis hingga 3 percobaan untuk error `ConnectionException` / HTTP `429` / `503`.
- **Operasional Queue Worker**: Mengidentifikasi worker daemon `sisarasa-queue` yang masih memegang snapshot `.env` lama sebelum `GEMINI_API_KEY` diisi dan me-restart worker agar `EvaluateQualityClaimJob` memakai key terbaru.

## [0.3.1] - 2026-12-02

### Fixed
- **Upload Foto Klaim Kualitas Mobile (`frontend/src/services/api.ts`, `orders/[id]/claim.tsx`)**: Mengganti upload multipart `submitQualityClaim()` dari `fetch()` (`expo/fetch` menolak objek `{ uri, name, type }` dengan error lokal `Unsupported FormDataPart implementation`) ke `uploadMultipartJson()` berbasis `XMLHttpRequest` (`timeout: 45s`), mengekstrak helper bersama `parseApiPayload()`, menyesuaikan kualitas foto kamera ke `0.6`, serta memastikan error non-transport di `executeFetchJson()` tidak tertimpa pesan offline palsu.

## [0.3.0] - 2026-12-02

### Added
- **Logo Brand `sisarasa.png` (Fase 5)**: Turunan aset logo resmi SisaRasa dari root `sisarasa.png` di seluruh portal web Laravel (`favicon`, header/sidebar Sidebar, halaman Login) dan aplikasi mobile Expo (`icon`, `splash-icon`, `android-icon-foreground`, header Beranda & Login).
- **Gemma 4 26B Vision Parser (Fase 5)**: `GemmaVisionClient` memakai model `gemma-4-26b-a4b-it` tanpa parameter JSON mode (`responseMimeType`/`responseSchema`), instruksi delimiter ketat `<SISARASA_OUTPUT>`, dan manual 5-stage parser + fallback key-value.
- **Verifikasi Foto Sampel Penjual & Slider Harga AI (Fase 6)**: Endpoint `POST /api/v1/merchant/boxes/analyze-sample` & portal `POST /stok/analyze-sample` dengan `BoxSampleVerificationService`, klasifikasi `edible` (Layak Makan) vs `inedible_compost_feed` (Tidak Layak Makan untuk pakan ternak/kompos konsumen), rentang harga wajar (`ai_price_min`..`ai_price_max`), dan slider penentu harga penjual di `/stok`.
- **Fulfillment Delivery, Ongkir, Role Driver & Live Tracking API (Fase 7)**: Pilihan `pickup` vs `delivery`, kalkulasi jarak & ongkir di `Geo::deliveryQuote`, akun `driver` (`driver@sisarasa.id`), `DeliveryService`, `DriverOrderController`, serta endpoint `GET /api/v1/boxes/{box}/delivery-quote`, `GET /api/v1/orders/{order}/tracking`, dan `/api/v1/driver/orders/*`.
- **Peta Leaflet.js 3D & Workspace Kurir (Fase 8)**: Komponen `<LeafletMap />` (WebView Expo + web iframe) & `<DeliveryMap />` portal web menggunakan `Leaflet.js` OpenStreetMap + ikon 3D open-source MIT (FluentUI Emoji 3D lokal), pelacakan kurir live (polling 4 detik), status kondisi makanan, serta tab kerja khusus kurir `(driver)`.
- **Penyelarasan UI/UX Stitch Warm Artisan & Halaman Konfirmasi Pesanan (Fase 9)**: Tipografi `Plus Jakarta Sans`, penyelarasan tab & layar Beranda, Detail Outlet, Checkout, serta Tiket QR/PIN `#FFF1EA` pada mobile, plus halaman portal `/pesanan` (`OrderConfirmation.tsx`) untuk verifikasi QR/PIN outlet dan pemantauan kurir aktif.

### Changed
- **QualityClaimService & Portal Validation**: Delegasi panggilan visi AI ke `GemmaVisionClient` serta penegakan rentang harga slider `[ai_price_min, ai_price_max]` saat penjual menyimpan Surprise Box di portal.
- **Database Migrations & Seeders**: Penambahan kolom kualitas/slider pada `surprise_boxes` dan dukungan role `driver` serta pelacakan pengiriman pada `users` & `orders` (kompatibel PostgreSQL 16 + SQLite `:memory:`).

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
