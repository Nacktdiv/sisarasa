# Changelog

Semua perubahan signifikan pada project **SisaRasa** dicatat di file ini berdasarkan prinsip Keep a Changelog dan Semantic Versioning (`MAJOR.MINOR.PATCH`).

## [Unreleased]

## [0.7.0] - 2026-12-03

### Added
- **Ekspansi Komponen `gluestack-ui` v5 Lintas Platform (`frontend/` & `backend/`)**:
  - Mobile (`frontend/src/components/ui/`): menambahkan `center`, `divider`, `form-control`, `icon`, `modal`, `pressable`, `progress`, `safe-area-view`, `scroll-view`, `switch`, `tabs`, dan `textarea`, serta varian semantik `warning` pada `badge`.
  - Web Portal (`backend/resources/js/Components/ui/`): menambahkan `box`, `text`, `divider`, `form-control`, `modal`, `progress`, `switch`, `table`, dan `tabs` (berbasis `@gluestack-ui/core/tabs/creator` dan `@gluestack-ui/core/progress/creator`).

### Changed
- **Minimalist Overhaul Aplikasi Mobile (`frontend/src/`)**:
  - Memindahkan seluruh layar pembeli dan kurir (`(tabs)/index.tsx`, `merchants/[id].tsx`, `checkout.tsx`, `(tabs)/orders.tsx`, `(tabs)/impact.tsx`, `orders/[id]/tracking.tsx`, `orders/[id]/claim.tsx`, `(driver)/index.tsx`, `(driver)/active.tsx`, `(driver)/profile.tsx`, `login.tsx`) serta komponen (`app-tabs.tsx`, `feedback-section-card.tsx`, `payment-help-card.tsx`, `leaflet-map.tsx`) ke komponen `gluestack-ui` v5 tanpa `StyleSheet.create` pada layar.
  - Menghapus elemen dekoratif/duplikat pada Beranda (banner promo *FLASH SURPLUS*, grid kategori duplikat, titik dekorasi tab bawah, kartu bersarang) serta mengganti kontrol mode & status ke `<Tabs>`, `<Switch>`, `<FormControl*>`, `<Textarea>`, dan `<Divider>`.
- **Minimalist Overhaul Web Portal (`backend/resources/js/`)**:
  - Mengubah navigasi sidebar `PortalLayout.tsx` ke `<Tabs orientation="vertical">` berbasis gluestack-ui v5 dan menghapus tautan header duplikat (`/pesanan`, `/stok`) yang gagal `403` saat diakses Admin.
  - Memperbarui seluruh halaman portal (`Login.tsx`, `Dashboard.tsx`, `StockManagement.tsx`, `OrderConfirmation.tsx`, `MerchantVerification.tsx`, `AnalyticsAndClaims.tsx`, `MerchantFeedback.tsx`, `AdminFeedback.tsx`) ke `<Modal*>`, `<Table*>`, `<Progress*>`, `<Switch>`, `<FormControl*>`, dan `<Divider>`, serta menghilangkan eyebrow badge berlebih di atas judul halaman.

### Removed
- Menghapus berkas template Expo yang tidak terpakai (`frontend/src/components/ui/collapsible.tsx`, `frontend/src/components/themed-text.tsx`, `frontend/src/components/themed-view.tsx`) dan menyelaraskan token warna non-semantik (`ring-indicator-*`, `bg-yellow-500`) di `frontend/src/components/ui/` ke token semantik *Warm Artisan*.

## [0.6.0] - 2026-12-03

### Added
- **NativeWind v5 & gluestack-ui v5 di Aplikasi Mobile (`frontend/`)**:
  - Menambahkan konfigurasi Tailwind CSS v4 + NativeWind `5.0.0-rc.2` (`metro.config.js`, `postcss.config.mjs`, `src/global.css`, `nativewind-env.d.ts`, `gluestack-ui.config.json`) dengan token *Warm Artisan* (`--primary`, `--secondary`, `--background`, `--card`, `--destructive`, `--destructive-foreground`) serta `@media (prefers-color-scheme: dark)` agar lolos bundling Web static SSR dan Android Hermes.
  - Menghasilkan komponen `gluestack-ui` v5 di `frontend/src/components/ui/` (`alert`, `badge`, `box`, `button`, `card`, `gluestack-ui-provider`, `heading`, `hstack`, `input`, `spinner`, `text`, `vstack`) dengan target sentuh minimum `44px` (`min-h-[44px]`) dan membungkus root app di `src/app/_layout.tsx` dengan `<GluestackUIProvider>`.
- **Pustaka gluestack-ui v5 di Web Portal (`backend/resources/js/`)**:
  - Memasang `@gluestack-ui/core`, `@gluestack-ui/utils` (`tva`, `withStyleContext`, `useStyleContext`), `tailwind-variants`, dan `react-native-web` pada Laravel + Inertia + Vite 8 + Tailwind CSS v4 (`vite.config.js`, `resources/css/app.css`, `resources/js/lib/safe-area-shim.tsx`) serta membungkus aplikasi Inertia di `resources/js/app.tsx` dengan `<GluestackUIProvider>`.
  - Menyusun modul primitif `resources/js/Components/ui/` (`alert`, `badge`, `button`, `card`, `gluestack-ui-provider`, `heading`, `hstack`, `input`, `spinner`, `vstack`) dengan API seragam lintas web dan mobile.

### Changed
- **Refactor Komponen & Layar UI ke gluestack-ui (`frontend/` & `backend/`)**:
  - Mobile: memperbarui `offline-banner.tsx`, `payment-help-card.tsx`, `feedback-section-card.tsx`, `login.tsx`, `(tabs)/impact.tsx`, `(driver)/profile.tsx`, dan pencarian/kartu status di `(tabs)/index.tsx` ke komponen gluestack-ui + NativeWind `className`.
  - Web Portal: memperbarui `PortalLayout.tsx`, `Login.tsx`, `Dashboard.tsx`, `StockManagement.tsx`, `OrderConfirmation.tsx`, `MerchantVerification.tsx`, `AnalyticsAndClaims.tsx`, `AdminFeedback.tsx`, dan `MerchantFeedback.tsx` untuk memakai komponen `@/Components/ui`.

## [0.5.1] - 2026-12-03

### Changed
- **Hapus Tampilan "Jendela Ambil" Toko**: Menghapus badge/kolom statis `Jendela Ambil` / `Jam Pick-Up` dari `Dashboard.tsx`, `MerchantVerification.tsx`, `merchants/[id].tsx`, `checkout.tsx`, `(tabs)/index.tsx`, dan `(tabs)/orders.tsx`, menggantikannya dengan jadwal pesanan per produk.
- **Visual Nonaktif (*Disabled*) untuk Produk Tutup Jadwal**: Kartu produk yang berada di luar jam/hari penerimaan pesanan kini tampil meredup (*disabled*) di Beranda mobile (`(tabs)/index.tsx`), Detail Outlet (`merchants/[id].tsx`), dan Portal Mitra (`StockManagement.tsx`).

## [0.5.0] - 2026-12-03

### Added
- **Jadwal Penerimaan Pesanan Per Produk oleh Mitra (Fase 14)**:
  - Migrasi `2026_12_03_140000_add_order_schedule_to_surprise_boxes_table.php` menambah `order_start_time`, `order_end_time`, dan `order_days` (`1..7` Senin–Minggu) pada `surprise_boxes`.
  - `SurpriseBox` menambahkan `isAcceptingOrdersAt()`, `orderScheduleLabel()`, dan `normalizedOrderDays()` (dukungan WIB `Asia/Jakarta` & rentang lintas tengah malam), diteruskan via `SurpriseBoxResource` serta ditegakkan di `OrderCheckoutService` (`422` jika di luar jadwal).
  - Portal Mitra `StockManagement.tsx` menambahkan pemilih jadwal (toggle hari + preset cepat + input jam buka-tutup) saat membuat paket baru maupun mengedit paket existing (`Jadwal & Edit`).
  - Aplikasi mobile menampilkan jadwal tiap paket dan menonaktifkan pemesanan saat di luar jadwal pada Beranda, Detail Outlet, dan Checkout.

## [0.4.0] - 2026-12-02

### Added
- **Kesegaran Penjual & Tempat Penyimpanan (`produced_at`, `storage_condition`) (Fase 10)**: Penjual wajib mencantumkan waktu pembuatan makanan dan kondisi penyimpanan (kulkas/chiller, freezer, penghangat, wadah tertutup suhu ruang, atau etalase terbuka) saat menganalisis sampel foto dan menyimpan box; `GemmaVisionClient` membandingkan usia produk terhadap waktu sekarang.
- **Bantuan Pembayaran Midtrans Multi-Aksi (Fase 10)**: Endpoint `POST /api/v1/orders/{order}/payment-help` (`sync_status`, `retry_snap` dengan suffix attempt baru agar bebas tabrakan Snap sekali-pakai, serta `sandbox_confirm` khusus non-produksi) beserta komponen `<PaymentHelpCard />` pada layar Checkout, Pesanan, dan Lacak Kurir.
- **Penilaian Bintang Pasca-Terima & Audit Kesesuaian Klaim AI (Fase 11)**: Pembeli dapat mengirim rating bintang `1–5`, foto kamera langsung, catatan ulasan, dan pilihan pengajuan refund baik setelah `picked_up` maupun `delivered`; skor bintang terakumulasi otomatis ke `surprise_boxes` (`rating_avg`, `rating_count`) dan `merchants` (`reputation_score`, `rating_count`); AI menilai `matches_seller_claim` & `consistency_verdict`.
- **Modul Feedback & Laporan Lintas Peran (Fase 12)**: Tabel `feedback_reports`, API `GET/POST /api/v1/feedback` untuk Pembeli & Driver, komponen `<FeedbackSectionCard />` di profil Pembeli & Driver, portal Mitra `/laporan-mitra` (`MerchantFeedback.tsx`), serta konsol Admin `/laporan` (`AdminFeedback.tsx`).
- **Peta Rute Jalan Efektif OpenStreetMap OSRM (Fase 13)**: Helper rute `routing.ts` (cache koordinat terkuantisasi ~37 m, endpoint `router.project-osrm.org/route/v1/driving`) dengan visualisasi polyline jalan asli dan badge jarak/ETA pada `<LeafletMap />` mobile maupun `<DeliveryMap />` web portal.

### Changed
- **Urutan Ketat Siklus Pesanan 6-Tahap (Fase 10)**: `Order::lifecycleStatus()` menertibkan status `belum_dibayar` → `mencari_driver` → `diproses` → `diambil` → `diantar` → `diterima`, dengan blokir bid/proses driver dan verifikasi kasir sebelum pembayaran berstatus `paid`.
- **Keputusan Refund Eksklusif oleh Mitra Outlet (Fase 11)**: `PATCH /klaim/{claim}` kini dibatasi khusus `portal.role:merchant` pemilik outlet pada `/pesanan` (`OrderConfirmation.tsx`); Admin tidak lagi dapat menyetujui/menolak refund (`403`).
- **Pemisahan Wewenang Admin Read-Only (Fase 12)**: Login Admin diarahkan ke `/kemitraan`; Admin hanya dapat memverifikasi pendaftaran & sertifikat halal, memantau interaksi Pembeli–Driver–Mitra secara read-only di `/analitik`, serta menindaklanjuti `/laporan`, sementara rute operasional (`/`, `/stok*`, `/pesanan`, `/pickup/verify`, `/klaim/*`) diblokir (`403`).

### Fixed
- **Pelacakan Pesanan & Tombol Ulasan Delivery**: Pesanan delivery yang belum dibayar kini tampil sebagai `Belum Dibayar` + kartu Bantuan Pembayaran alih-alih melompat ke `Mencari Driver`, dan pesanan delivery berstatus `delivered` kini membuka tombol `Beri Rating & Verifikasi Foto`.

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
