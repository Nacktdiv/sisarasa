# Roadmap Pengembangan Backend & Frontend SisaRasa

Dokumen ini menjadi panduan eksekusi bertahap untuk **SisaRasa** (`backend/` Laravel 13 + Inertia React dan `frontend/` Expo React Native) dengan memadukan tiga acuan:

1. **Ponytail (Minimal & YAGNI)**: setiap fase hanya membangun potongan kerja paling ringkas yang utuh *end-to-end*, memakai fitur bawaan Laravel/Expo tanpa dependensi atau abstraksi spekulatif.
2. **Software Design Philosophy (Deep Modules)**: kompleksitas bisnis & protokol eksternal disembunyikan di balik modul service yang antarmukanya sederhana dan tahan perubahan.
3. **Sisarasa Stitch**: seluruh UI mobile mengacu pada [DESIGN.md](./DESIGN.md) (*Sisarasa Warm Artisan*) dan katalog layar pada [.agents/skills/sisarasa-stitch/references/screens.md](./.agents/skills/sisarasa-stitch/references/screens.md).

---

## Keputusan Arsitektur & Batasan Ruang Lingkup

### Keputusan Disepakati
- **Autentikasi Mobile (Fase 1 & Fase 7)**: Email + Password standar Laravel Sanctum (`users.email`, `users.password`) untuk peran `buyer` dan `driver`.
- **Mode Pembayaran Dev (Fase 2)**: Jika `MIDTRANS_SERVER_KEY` di `backend/.env` kosong, `MidtransClient` berjalan dalam mode sandbox lokal (*auto-paid*) agar alur Tiket QR & Delivery dapat langsung diuji.
- **Tanpa SDK Pihak Ketiga Baru (Backend)**: Integrasi Midtrans, Gemma/Gemini Vision, WhatsApp Gateway, dan FCM tetap menggunakan `Illuminate\Support\Facades\Http` bawaan Laravel.
- **Engine AI Vision Gemma 4 26B (Fase 5–6)**: Seluruh panggilan AI Vision memakai **`gemma-4-26b-a4b-it`** melalui deep module `GemmaVisionClient`. Karena Gemma 4 26B tidak mendukung `responseMimeType: application/json`, `responseSchema`, atau `systemInstruction`, seluruh aturan keluaran ditulis dalam prompt strict bertag `<SISARASA_OUTPUT>...</SISARASA_OUTPUT>` dan diurai oleh parser manual multi-tahap (tag JSON -> fence JSON -> regex key-value).
- **Mode Fulfillment Ganda & Peta Leaflet 3D (Fase 7–8)**: Konsumen memilih **Self-Pickup QR** atau **Pesan Antar (Delivery)**. Peta penuh memakai **`Leaflet.js`** + OpenStreetMap + aset ikon 3D open-source lokal (`backend/public/images/map/` dan `frontend/assets/map/`). Di mobile Android/iOS, `Leaflet.js` dirender via `react-native-webview` agar tetap kompatibel penuh dengan Expo Go. Tracking kurir menggunakan HTTP polling tiap 4 detik (`shortcut: HTTP polling 4 detik; upgrade ke Laravel Reverb bila kurir aktif konkuren >100`).
- **Logo Resmi Proyek (Fase 5)**: Seluruh ikon aplikasi mobile, splash screen, favicon, sidebar Web Portal, dan header memakai logo [sisarasa.png](./sisarasa.png) di root repository.

### Pemangkasan Scope Mockup Stitch (YAGNI)
Mockup visual Stitch memuat beberapa elemen konseptual yang **tidak ada pada PRD & skema database SisaRasa**, sehingga tetap dipotong:
- **Dipotong**: Dompet **SisarasaPay / Top Up** pada layar *Beranda* — pembayaran menggunakan **Midtrans** (atau mode dev *auto-paid*).
- **Dipotong**: Opsi **Tunai di Tempat (COD)** dan keranjang multi-outlet — sesuai kolom `orders.box_id`, 1 transaksi checkout memesan 1 jenis Surprise Box (`quantity` / 1 paket) baik untuk *Self-Pickup* maupun *Delivery*.

### Peta Deep Modules (`backend/app/Services/` & `frontend/src/services/`)

| Modul | Tanggung Jawab Tersembunyi | Antarmuka Publik Ringkas |
| :--- | :--- | :--- |
| `GemmaVisionClient` | Endpoint `gemma-4-26b-a4b-it`, payload multimodal tanpa `responseSchema`/`responseMimeType`, prompt strict `<SISARASA_OUTPUT>`, parser JSON manual + fallback key-value regex | `analyzeImage()` |
| `BoxSampleVerificationService` | Simpan foto sampel harian penjual, audit kelayakan makan (`0–100%`), klasifikasi `edible` vs `inedible_compost_feed`, hitung & clamp rentang harga wajar AI | `analyzeSample()` |
| `OrderCheckoutService` | `DB::transaction`, `lockForUpdate()`, hitung kupon & ongkir delivery, buat `qr_token`, `locked_until`, hadiah poin/CO2e (`awardRescueRewards`), pengembalian stok kedaluwarsa | `reserveBox()`, `markPaid()`, `releaseExpiredOrders()`, `completePickup()`, `awardRescueRewards()` |
| `DeliveryService` | State machine kurir atomik (`waiting_driver -> assigned -> picking_up -> on_the_way -> delivered`), koordinat GPS driver, status kondisi makanan | `availableJobs()`, `acceptOrder()`, `updateDriverLocation()`, `updateStatusAndCondition()` |
| `MidtransClient` | Payload HTTP Snap/QRIS, verifikasi signature SHA-512, fallback sandbox dev | `createTransaction()`, `verifySignature()` |
| `QualityClaimService` | Simpan foto klaim lokal, validasi kepemilikan & status order, dispatch job evaluasi via `GemmaVisionClient` | `submitClaim()`, `evaluateWithGemini()` |
| `WhatsAppBotService` | Verifikasi webhook secret, parser perintah mitra (`STOK`, `BUKA`, `TUTUP`), kirim pesan pengingat | `handleIncoming()`, `sendStockReminder()` |
| `LeafletMap` (`frontend/` & `backend/`) | Inisialisasi `Leaflet.js` + tile OSM, ikon 3D open-source (`driver-3d.png`, `merchant-3d.png`, `buyer-3d.png`), update koordinat marker mulus tanpa reload | `<LeafletMap />` / `<DeliveryMap />` |
| `frontend/src/services/api.ts` | Penyimpanan token `SecureStore`, header Bearer, timeout & retry `GET`, normalisasi `ApiError` | `login()`, `register()`, `fetchNearbyBoxes()`, `fetchMerchantDetail()`, `createOrder()`, `fetchOrderTracking()`, `driverAcceptOrder()`, `submitQualityClaim()` |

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

## Fase 5 — Branding Logo `sisarasa.png` & Migrasi AI ke `gemma-4-26b-a4b-it` (Selesai)

**Tujuan**: Menggunakan [sisarasa.png](./sisarasa.png) sebagai logo resmi Web & Mobile serta mengisolasi integrasi Vision AI ke **`gemma-4-26b-a4b-it`** dengan prompt strict dan parser manual tanpa mode JSON API.

### Checklist Backend (`backend/`)
- [x] Salin & olah [sisarasa.png](./sisarasa.png) ke `public/images/sisarasa-logo.png` dan `public/favicon.png`; pasang di `resources/views/app.blade.php`, `resources/js/Layouts/PortalLayout.tsx`, dan `resources/js/Pages/Login.tsx`.
- [x] Perbarui default `GEMINI_MODEL` pada `config/services.php` dan `.env.example` menjadi `gemma-4-26b-a4b-it`.
- [x] Buat deep module `app/Services/GemmaVisionClient.php` (`analyzeImage()`): kirim payload multimodal tanpa `responseMimeType`, `responseSchema`, maupun `systemInstruction`; paksa output strict bertag `<SISARASA_OUTPUT>...</SISARASA_OUTPUT>` dan parse lewat tahapan: ekstrak tag -> bersihkan markdown fence -> ekstrak `{...}` seimbang -> `json_decode` -> fallback key-value regex.
- [x] Refaktor `app/Services/QualityClaimService.php` agar memanggil `GemmaVisionClient` (menghapus kode HTTP & JSON decoder duplikat).
- [x] Tambah Unit/Feature Test `tests/Unit/GemmaVisionClientTest.php` & update `tests/Feature/ApiPhase3Test.php` untuk memverifikasi payload bebas `responseMimeType` dan parser multi-tahap.

### Checklist Frontend (`frontend/`)
- [x] Salin & generate aset dari [sisarasa.png](./sisarasa.png) ke `assets/images/icon.png`, `splash-icon.png`, `android-icon-foreground.png`, `favicon.png`, dan `brand-logo.png`.
- [x] Perbarui `app.json` serta tampilkan `brand-logo.png` pada header `src/app/(tabs)/index.tsx` dan `src/app/login.tsx`.

### Verifikasi Fase 5
```bash
docker compose exec app php artisan test
cd backend && npm run typecheck && npm run build
cd frontend && npx tsc --noEmit
```

---

## Fase 6 — Verifikasi Foto Sampel Penjual, Klasifikasi Layak/Kompos & Slider Harga AI (Selesai)

**Tujuan**: Sebelum memposting paket harian, penjual memfoto/mengunggah sampel makanan; `gemma-4-26b-a4b-it` menghasilkan persentase kelayakan (`0–100%`), klasifikasi *Layak Makan* vs *Tidak Layak Makan (Pakan Ternak / Kompos)*, dan rentang harga wajar untuk slider penjual.

### Checklist Backend (`backend/`)
- [x] Buat migrasi `add_quality_verification_to_surprise_boxes_table.php` (`sample_photo_url`, `edibility_status` enum `edible` | `inedible_compost_feed`, `quality_score`, `ai_price_min`, `ai_price_max`, `ai_analysis_json`).
- [x] Perbarui `app/Models/SurpriseBox.php` dan `app/Http/Resources/Api/V1/SurpriseBoxResource.php` (plus filter `edibility_status` di `SurpriseBoxController::nearby`).
- [x] Buat deep module `app/Services/BoxSampleVerificationService.php` (`analyzeSample()`): simpan foto ke `storage/app/public/box-samples`, panggil `GemmaVisionClient`, klasifikasi `edible` vs `inedible_compost_feed`, hitung & clamp `[suggested_price_min, suggested_price_max]` (kelipatan Rp 500, aman `>= 500` dan `<= original_price`, fallback wajar saat API key kosong).
- [x] Tambah endpoint `POST /stok/analyze-sample` (Web Portal) dan `POST /api/v1/merchant/boxes/analyze-sample` (API Sanctum role `merchant`/`admin`), serta perbarui `PortalController::storeBox` untuk menyimpan hasil verifikasi & memvalidasi harga dalam rentang AI.
- [x] Tambah `tests/Feature/Phase6BoxSampleVerificationTest.php`.

### Checklist Frontend & Web Portal (`backend/resources/js/` & `frontend/`)
- [x] Perbarui `backend/resources/js/Pages/StockManagement.tsx`: tambah langkah wajib foto/kamera sampel makanan -> panel skor persentase kelayakan & badge klasifikasi AI -> **Range Slider harga (`ai_price_min` – `ai_price_max`)** -> tombol Upload/Simpan Paket.
- [x] Perbarui `frontend/src/types/sisarasa.ts`, `src/app/(tabs)/index.tsx`, `src/app/merchants/[id].tsx`, dan `src/app/checkout.tsx`: tampilkan foto sampel, skor `%`, badge *Layak Makan* vs *Pakan Ternak / Kompos*, filter kategori di Beranda, dan banner peringatan khusus non-konsumsi saat checkout item pakan ternak/kompos.

### Verifikasi Fase 6
```bash
docker compose exec app php artisan test
cd backend && npm run typecheck && npm run build
cd frontend && npx tsc --noEmit
```

---

## Fase 7 — Backend Fulfillment Delivery, Ongkir, Role `driver` & Live Tracking API (Selesai)

**Tujuan**: Mengaktifkan mode `delivery`, biaya ongkir berbasis jarak, role akun `driver`, state machine pengantaran atomik, serta API live GPS tracking.

### Checklist Backend (`backend/`)
- [x] Buat migrasi `add_delivery_support_to_users_and_orders.php`: perluas `users.role` (`buyer`, `merchant`, `admin`, `driver` — aman untuk PostgreSQL `CHECK` & SQLite) dan tambah kolom delivery pada `orders` (`fulfillment_type`, `delivery_status`, `driver_id`, `delivery_address`, `delivery_latitude`, `delivery_longitude`, `delivery_fee`, `delivery_notes`, `food_condition_status`, `food_condition_note`, `driver_latitude`, `driver_longitude`, `driver_location_updated_at`).
- [x] Perbarui `app/Models/Order.php`, `app/Models/User.php`, `app/Http/Resources/Api/V1/OrderResource.php`, dan `database/seeders/DatabaseSeeder.php` (tambah `driver@sisarasa.id` / `password`).
- [x] Perbarui `app/Services/OrderCheckoutService.php`: dukung `fulfillmentType` (`pickup` | `delivery`), hitung ongkir Haversine (`Rp 5.000` dasar + `Rp 2.000/km`), set `delivery_status = 'waiting_driver'` saat lunas, dan ekstrak `awardRescueRewards()`.
- [x] Buat `app/Services/DeliveryService.php`, `app/Http/Middleware/EnsureApiRole.php`, dan `app/Http/Controllers/Api/V1/DriverOrderController.php`:
  - `GET /api/v1/orders/{order}/tracking` (untuk pemilik order)
  - `GET /api/v1/driver/orders/available`, `GET /api/v1/driver/orders/active`, `POST /api/v1/driver/orders/{order}/accept`, `PATCH /api/v1/driver/orders/{order}/location`, `PATCH /api/v1/driver/orders/{order}/status`.
- [x] Tambah `tests/Feature/Phase7DeliveryTest.php` (uji ongkir, guard role `driver`, atomic accept tanpa race condition, update GPS & kondisi makanan, serta reward saat `delivered`).

### Verifikasi Fase 7
```bash
docker compose exec app php artisan test
```

---

## Fase 8 — Peta `Leaflet.js` (Ikon 3D Open-Source), Live Tracking Konsumen & Antarmuka Driver (Selesai)

**Tujuan**: Menghadirkan peta penuh `Leaflet.js` + OpenStreetMap dengan ikon 3D open-source di Web & Mobile, layar pantau kurir untuk konsumen, dan tampilan operasional akun Driver.

### Checklist Aset & Komponen Peta (`backend/` & `frontend/`)
- [x] Unduh dan simpan lokal aset ikon 3D open-source lisensi MIT (FluentUI Emoji 3D) ke `backend/public/images/map/` dan `frontend/assets/map/` (`driver-3d.png`, `merchant-3d.png`, `buyer-3d.png`).
- [x] Buat komponen `frontend/src/components/leaflet-map.tsx` (memakai `react-native-webview` di Android/iOS dan DOM/iframe di Expo Web) dengan update koordinat marker 3D mulus via bridge JS dan polyline rute.
- [x] Buat komponen `backend/resources/js/Components/DeliveryMap.tsx` (React + `leaflet`) untuk memantau pengantaran aktif di Web Portal.

### Checklist Aplikasi Konsumen & Driver (`frontend/`)
- [x] Perbarui `src/app/checkout.tsx`: tambah *Fulfillment Toggle* (**Ambil Sendiri** vs **Pesan Antar**), pemilih titik antar pada peta Leaflet, input alamat/catatan, dan ringkasan ongkir live.
- [x] Buat `src/app/orders/[id]/tracking.tsx` & perbarui `src/app/(tabs)/orders.tsx`: tampilkan peta live `Leaflet.js` 3D (polling 4 detik), stepper status pengantaran, info kurir, dan status kondisi makanan saat diantar.
- [x] Buat mode khusus `role === 'driver'` di `src/app/_layout.tsx` dan `src/app/(driver)/` (`index.tsx` daftar order masuk, `active.tsx` navigasi peta Leaflet 3D + `expo-location` live GPS + kontrol kondisi makanan & tahap antar, `profile.tsx`).

### Verifikasi Fase 8
```bash
cd backend && npm run typecheck && npm run build
cd frontend && npx tsc --noEmit && npx expo export --platform web
```

---

## Fase 9 — Penyelarasan UI/UX Presisi Google Stitch (Web Dashboard & Mobile Android) (Selesai)

**Tujuan**: Memastikan tampilan visual, tata letak, tipografi `Plus Jakarta Sans`, dan komponen Web Portal serta Aplikasi Android selaras dengan referensi Stitch (`projects/13011924737019683193`) dan [DESIGN.md](./DESIGN.md).

### Checklist Stitch & Frontend/Web
- [x] Unduh & simpan snapshot HTML/PNG dari 10 layar Stitch utama di [.agents/skills/sisarasa-stitch/references/screens.md](./.agents/skills/sisarasa-stitch/references/screens.md) serta generate layar Stitch baru *Lacak Pesan Antar Live* (`a04a708e96084267ab9ad871bf75165d`); catatan: generasi layar Stitch *Mode Kurir* terhenti karena HTTP/2 timeout dan *Verifikasi Sampel & Slider* belum digenerate terpisah (UI mengikuti Warm Artisan `DESIGN.md`).
- [x] Muat font `Plus Jakarta Sans` di `frontend/` (`@expo-google-fonts/plus-jakarta-sans` + `expo-font`).
- [x] Implementasikan `OrderConfirmation.tsx` (`/pesanan` untuk verifikasi QR/PIN & peta delivery aktif) serta selaraskan `PortalLayout.tsx` dan `MerchantVerification.tsx` terhadap Stitch Desktop Warm Artisan.
- [x] Selaraskan layar mobile utama (`(tabs)/index.tsx`, `merchants/[id].tsx`, `checkout.tsx`, `(tabs)/orders.tsx`, `app-tabs.tsx` dengan *Fulfillment Toggle*, kartu produk, PIN box `#FFF1EA`, dan indikator titik tab aktif `#9E432A`) terhadap Stitch Mobile.

### Verifikasi Fase 9
```bash
docker compose exec app php artisan test
cd backend && npm run typecheck && npm run build
cd frontend && npx tsc --noEmit && npx expo export --platform web
```
- Catatan: verifikasi lint ESLint Expo (`npm run lint`) belum dikonfigurasi pada repo, sehingga validasi mobile dijalankan lewat `tsc --noEmit` + `expo export --platform web`.

---

## Fase 10 — Kesegaran Penjual (`produced_at` + Penyimpanan), Lifecycle 6-Tahap & Bantuan Bayar Midtrans (Selesai)

**Tujuan**: Memberikan konteks usia makanan & tempat penyimpanan pada Gemma AI agar estimasi kesegaran dan rentang harga lebih akurat, menertibkan urutan status pesanan 6-tahap (`belum_dibayar` → `mencari_driver` → `diproses` → `diambil` → `diantar` → `diterima`), dan menyediakan tombol bantuan pembayaran Midtrans.

### Checklist Backend & UI (`backend/` & `frontend/`)
- [x] Tambah migrasi `add_freshness_and_payment_help_columns.php` (`produced_at`, `storage_condition`, `storage_detail` pada `surprise_boxes`; `midtrans_order_id`, `payment_url`, `snap_token`, `payment_attempts` pada `orders`).
- [x] Perbarui `BoxSampleVerificationService.php`, `StockManagement.tsx`, dan `PortalController.php` agar `produced_at` & `storage_condition` wajib diisi dan dievaluasi Gemma AI / fallback usia-suhu.
- [x] Perbarui `Order::lifecycleStatus()`, `DeliveryService.php` (guard `payment_status === 'paid'`), `MidtransClient.php`, dan `OrderCheckoutService::assistPayment()`.
- [x] Tambah endpoint `POST /api/v1/orders/{order}/payment-help` (`sync_status`, `retry_snap`, `sandbox_confirm`) serta komponen mobile `<PaymentHelpCard />` pada `checkout.tsx`, `(tabs)/orders.tsx`, dan `orders/[id]/tracking.tsx`.
- [x] Tambah `tests/Feature/Phase10FreshnessAndPaymentHelpTest.php`.

---

## Fase 11 — Penilaian Bintang Pasca-Terima, Verifikasi Foto AI vs Klaim Penjual & Refund Eksklusif Mitra (Selesai)

**Tujuan**: Mengubah alur pasca-penerimaan menjadi penilaian langsung oleh pembeli (foto kamera, bintang 1–5, pesan, pilihan refund), mengakumulasi bintang produk dan toko, mengaudit kesesuaian foto dengan klaim penjual, serta menyerahkan keputusan refund eksklusif ke Mitra pemilik outlet.

### Checklist Backend, Portal & Mobile (`backend/` & `frontend/`)
- [x] Tambah migrasi `extend_reviews_ratings_on_claims_boxes_merchants.php` (`rating`, `buyer_notes`, `refund_requested`, `resolved_by`, `resolved_at`, `claim_status` mendukung `none`; `rating_avg`, `rating_count` pada `surprise_boxes` & `merchants`).
- [x] Perbarui `QualityClaimService.php`: buka pengiriman ulasan saat `lifecycleStatus() === 'diterima'` (`picked_up` atau `delivered`), hitung ulang agregasi bintang produk & toko secara atomik, dan perbarui prompt Gemma AI untuk menghasilkan `matches_seller_claim` & `consistency_verdict`.
- [x] Pindahkan rute `PATCH /klaim/{claim}` ke middleware `portal.role:merchant` dan tampilkan panel keputusan refund Mitra di `OrderConfirmation.tsx` (`/pesanan`), sedangkan `AnalyticsAndClaims.tsx` bersifat pantauan tanpa aksi.
- [x] Perbarui `frontend/src/app/orders/[id]/claim.tsx`, `(tabs)/orders.tsx`, `tracking.tsx`, `(tabs)/index.tsx`, dan `merchants/[id].tsx` untuk input bintang, pilihan refund, status AI kesesuaian, serta tampilan rating terakumulasi.
- [x] Tambah `tests/Feature/Phase11ReviewRatingRefundTest.php`.

---

## Fase 12 — Pemisahan Wewenang Admin (Hanya Verifikasi & Pantauan Read-Only) & Modul Feedback Lintas Peran (Selesai)

**Tujuan**: Membatasi peran Admin hanya pada verifikasi pendaftaran, pemantauan read-only interaksi Pembeli–Driver–Mitra, serta pengelolaan Feedback & Laporan dari Pembeli, Driver, dan Mitra tanpa dapat melakukan proses operasional apapun.

### Checklist Backend, Portal & Mobile (`backend/` & `frontend/`)
- [x] Buat migrasi `create_feedback_reports_table.php` dan model `FeedbackReport`.
- [x] Tambah API `GET/POST /api/v1/feedback` (`FeedbackReportController` + `FeedbackReportResource`) dan routes portal `/laporan` (Admin) serta `/laporan-mitra` (Mitra).
- [x] Pisahkan `routes/web.php` (`portal.role:merchant` vs `portal.role:admin`), redirect login Admin ke `/kemitraan` (`AuthController`), dan pisahkan menu `PortalLayout.tsx` berdasarkan peran.
- [x] Bangun `AdminFeedback.tsx`, `MerchantFeedback.tsx`, pantauan akun terdaftar di `MerchantVerification.tsx`, tabel interaksi read-only di `AnalyticsAndClaims.tsx`, dan komponen mobile `<FeedbackSectionCard />` di `(tabs)/impact.tsx` serta `(driver)/profile.tsx`.
- [x] Tambah `tests/Feature/Phase12AdminAndFeedbackTest.php`.

---

## Fase 13 — Peta Rute Jalan Efektif OpenStreetMap OSRM (Selesai)

**Tujuan**: Mengganti polyline garis lurus pada peta mobile dan portal web dengan rute jalan raya/permukiman efektif menggunakan OpenStreetMap OSRM lengkap dengan cache koordinat `>= 30 m` dan estimasi jarak/waktu tempuh.

### Checklist Web & Mobile (`backend/resources/js/` & `frontend/src/`)
- [x] Buat helper rute `frontend/src/lib/routing.ts` dan `backend/resources/js/lib/routing.ts` (`fetchEffectiveRoadRoute`, `resolveDeliveryWaypoints`, cache grid ~37 m, fallback garis putus-putus hanya saat OSRM offline).
- [x] Perbarui `<LeafletMap />` (`leaflet-map.tsx`) + badge ETA `Rute Jalan · X km (±Y mnt)` dan `<DeliveryMap />` (`DeliveryMap.tsx`) serta `tracking.tsx` & `(driver)/active.tsx`.

---

## Fase 14 — Jadwal Penerimaan Pesanan Per Produk oleh Mitra (Selesai)

**Tujuan**: Memberikan kebebasan kepada setiap mitra untuk mengatur sendiri jadwal hari aktif dan jam buka-tutup penerimaan pesanan pada masing-masing produk Surprise Box secara independen.

### Checklist Backend, Portal & Mobile (`backend/` & `frontend/`)
- [x] Tambah migrasi `add_order_schedule_to_surprise_boxes_table.php` (`order_start_time`, `order_end_time`, `order_days`).
- [x] Tambah helper terpusat `SurpriseBox::isAcceptingOrdersAt()`, `orderScheduleLabel()`, dan `normalizedOrderDays()` (mendukung zona `Asia/Jakarta` WIB & jadwal lintas tengah malam).
- [x] Perbarui `SurpriseBoxResource`, `SurpriseBoxController::nearby`, dan `OrderCheckoutService::reserveBox` (blokir `422` bila memesan di luar jadwal produk).
- [x] Perbarui `PortalController` & `StockManagement.tsx` (form pembuatan + modal `Jadwal & Edit` produk dengan preset `Setiap Hari` / `Sen–Jum` / `Sab–Min`, toggle 7 hari, dan input waktu).
- [x] Perbarui mobile `types/sisarasa.ts`, `(tabs)/index.tsx`, `merchants/[id].tsx`, dan `checkout.tsx` untuk menampilkan jadwal produk & menonaktifkan pesanan saat tutup jadwal.
- [x] Tambah `tests/Feature/Phase14ProductOrderScheduleTest.php`.

---

## Fase 15 — Penghapusan Tampilan Jendela Ambil & Status Disabled Produk (Selesai)

**Tujuan**: Menghapus badge/info statis *Jendela Ambil* / *Jam Pick-Up* toko agar jadwal mengikuti waktu pesan masing-masing produk serta memberi status visual meredup (*disabled*) ketika produk berada di luar jadwal pesan.

- [x] Hapus kolom/badge `Jendela Ambil` pada Web Portal (`Dashboard.tsx`, `MerchantVerification.tsx`) dan mobile (`(tabs)/index.tsx`, `merchants/[id].tsx`, `checkout.tsx`, `(tabs)/orders.tsx`).
- [x] Terapkan tampilan visual meredup (*disabled*) untuk produk tutup jadwal pada Beranda, Detail Outlet, dan `StockManagement.tsx`.

---

## Fase 16 — Integrasi Tailwind CSS Mobile (NativeWind v5) & gluestack-ui v5 Lintas Platform (Selesai)

**Tujuan**: Meningkatkan kualitas UI/UX dan konsistensi pengembangan dengan menerapkan NativeWind (`tailwindcss` v4) di aplikasi mobile serta pustaka **gluestack-ui v5** di kedua platform (Aplikasi Mobile & Web Portal).

### Checklist Mobile (`frontend/`)
- [x] Konfigurasi `nativewind@5.0.0-rc.2` + `react-native-css@4.0.0-rc.1` + Tailwind CSS v4 (`metro.config.js`, `postcss.config.mjs`, `src/global.css`, `nativewind-env.d.ts`, `gluestack-ui.config.json`) dengan token *Warm Artisan*.
- [x] Tambah komponen `src/components/ui/` (`alert`, `badge`, `box`, `button`, `card`, `gluestack-ui-provider`, `heading`, `hstack`, `input`, `spinner`, `text`, `vstack`) bertarget sentuh `>= 44px` serta wrap `src/app/_layout.tsx` dengan `<GluestackUIProvider>`.
- [x] Refactor `offline-banner.tsx`, `payment-help-card.tsx`, `feedback-section-card.tsx`, `login.tsx`, `(tabs)/impact.tsx`, `(driver)/profile.tsx`, dan `(tabs)/index.tsx` ke NativeWind + gluestack-ui.

### Checklist Web Portal (`backend/`)
- [x] Integrasi `@gluestack-ui/core`, `@gluestack-ui/utils` (`tva`, `withStyleContext`), `tailwind-variants`, dan `react-native-web` dengan Vite 8 + Tailwind CSS v4 (`vite.config.js`, `resources/css/app.css`, `resources/js/lib/safe-area-shim.tsx`, `resources/js/app.tsx`).
- [x] Bangun primitif web `resources/js/Components/ui/` (`alert`, `badge`, `button`, `card`, `gluestack-ui-provider`, `heading`, `hstack`, `input`, `spinner`, `vstack`) dan refactor `PortalLayout.tsx` + 8 halaman portal Inertia.

---

## Fase 17 — Overhaul UI Minimalis Berbasis Komponen `gluestack-ui` v5 Lintas Platform (Selesai)

**Tujuan**: Merombak antarmuka Web Portal dan aplikasi Mobile agar sepenuhnya berbasis komponen `gluestack-ui` v5 dengan desain minimalis bebas elemen dekoratif berlebih (*zero StyleSheet.create* di layar mobile, sidebar `<Tabs>` vertikal pada web, dan token warna semantik Warm Artisan).

### Checklist Mobile (`frontend/`)
- [x] Tambah 12 komponen `gluestack-ui` v5 (`center`, `divider`, `form-control`, `icon`, `modal`, `pressable`, `progress`, `safe-area-view`, `scroll-view`, `switch`, `tabs`, `textarea`), tambahkan varian semantik `warning` di `badge`, dan ganti token non-semantik (`ring-indicator-*`, `bg-yellow-500`) dengan token semantik Warm Artisan.
- [x] Overhaul minimalis seluruh layar & komponen mobile: Beranda `(tabs)/index.tsx` (hapus banner promo *FLASH SURPLUS* & grid duplikat, pakai `<Tabs>` + filter chips ringkas), `merchants/[id].tsx`, `checkout.tsx`, `(tabs)/orders.tsx`, `orders/[id]/tracking.tsx`, `orders/[id]/claim.tsx`, `(driver)/index.tsx` (`<Switch>` On Bid), `(driver)/active.tsx`, `(driver)/profile.tsx`, `login.tsx`, `(tabs)/impact.tsx`, `app-tabs.tsx`, `feedback-section-card.tsx`, `payment-help-card.tsx`, `leaflet-map.tsx`, serta hapus berkas template mati (`collapsible.tsx`, `themed-text.tsx`, `themed-view.tsx`).

### Checklist Web Portal (`backend/`)
- [x] Tambah primitif `gluestack-ui` web: `box.tsx`, `text.tsx`, `divider.tsx`, `form-control.tsx`, `modal.tsx`, `progress.tsx`, `switch.tsx`, `table.tsx`, dan `tabs.tsx` (`@gluestack-ui/core/tabs/creator`) di `resources/js/Components/ui/`.
- [x] Refactor sidebar `PortalLayout.tsx` memakai `<Tabs orientation="vertical">` serta hapus tautan header duplikat (`/pesanan`, `/stok`) yang tidak valid untuk peran Admin; overhaul seluruh halaman (`Login.tsx`, `Dashboard.tsx`, `StockManagement.tsx`, `OrderConfirmation.tsx`, `MerchantVerification.tsx`, `AnalyticsAndClaims.tsx`, `MerchantFeedback.tsx`, `AdminFeedback.tsx`) memakai `<Modal*>`, `<Table*>`, `<Progress*>`, `<Switch>`, `<FormControl*>`, `<Divider>`, dan tata letak minimalis tanpa eyebrow pill berlebih.

---

## Git Workflow Tree & Aturan Commit Pengembangan Selanjutnya

Aturan lengkap tersimpan di [AGENTS.md](./AGENTS.md) dan catatan rilis di [CHANGELOG.md](./CHANGELOG.md). Setiap fase dikerjakan pada branch singkat dari `main` dengan urutan *atomic commits*:

```text
main (v0.7.0, selalu deployable)
 ├── feature/fase-10-freshness-lifecycle-payment   (merged)
 ├── feature/fase-11-review-rating-merchant-refund (merged)
 ├── feature/fase-12-admin-monitor-feedback        (merged)
 ├── feature/fase-13-osrm-road-routing             (merged)
 ├── feature/fase-14-product-order-schedule        (merged)
 ├── feature/fase-16-nativewind-gluestack-ui       (merged)
 └── feature/fase-17-gluestack-minimal-overhaul    (merged)
```
