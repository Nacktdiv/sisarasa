# SisaRasa — Aplikasi Penyelamatan Pangan (Food Rescue) Indonesia

Project workspace untuk **SisaRasa** sesuai *Product Requirements Document (PRD)*: menghubungkan mitra kuliner UMKM (bakery, kafe, restoran) di Kota Kediri & sekitarnya dengan konsumen (*Food Hero*) melalui konsep **Surprise Box** berharga diskon 50%–70% dengan mekanisme *self-pickup* berbasis QR Code.

## Struktur Project

```text
sisarasa/
├── backend/                 # Laravel 13 + Sanctum REST API + Inertia.js (React + TypeScript + Tailwind v4)
│   ├── app/
│   │   ├── Http/Controllers/Api/V1/
│   │   └── Models/          # User, Merchant, SurpriseBox, Coupon, Order, QualityClaim, Bookmark
│   ├── database/
│   │   ├── migrations/      # Skema database inti SisaRasa (PostgreSQL)
│   │   └── seeders/         # Seeder akun Admin, Mitra Kediri, & Food Hero
│   ├── resources/js/        # Web Dashboard Admin & Mitra (Inertia + React + TypeScript)
│   └── docker/              # Konfigurasi Nginx & PHP
├── frontend/                # Mobile App Pembeli (React Native + Expo SDK 58 + TypeScript + Expo Router)
│   └── src/
│       ├── app/             # Tab Jelajah (index), Tiket QR (orders), Dampak (impact)
│       ├── services/        # HTTP client API Laravel + SecureStore token
│       └── types/           # Kontrak tipe data API & entitas PRD
├── docker-compose.yml       # PostgreSQL (PostGIS 16), Redis 7, PHP 8.3 FPM, Nginx, Queue & Scheduler
└── Makefile                 # Shortcut perintah Docker & frontend
```

## Tech Stack

- **Backend & Web Dashboard (`backend/`)**: Laravel 13 (PHP 8.3), Laravel Sanctum, Inertia.js + React 19 + TypeScript + Tailwind CSS v4 + `Leaflet.js` (monitor pengantaran).
- **Vision AI (`GemmaVisionClient`)**: Google Gemini REST API dengan model **`gemma-4-26b-a4b-it`** (mode non-JSON strict prompt + parser manual multi-tahap) untuk audit foto sampel makanan harian penjual serta klaim kualitas pembeli.
- **Database & Cache**: PostgreSQL 16 (image `postgis/postgis:16-3.4` dengan query geospasial `ST_DWithin`) & Redis 7 via Docker Compose.
- **Mobile App (`frontend/`)**: React Native (Expo SDK 58, TypeScript, Expo Router), `expo-location`, `expo-camera`, `expo-secure-store`, `react-native-qrcode-svg`, dan `react-native-webview` untuk peta `Leaflet.js` + ikon 3D open-source.
- **Logo Resmi**: Root [sisarasa.png](./sisarasa.png) dipakai seragam pada aset mobile Expo dan Web Portal.

## Cara Menjalankan

### 1. Menjalankan Backend & Database (Docker)

```bash
# Jalankan PostgreSQL, Redis, PHP-FPM, Nginx, Queue, dan Scheduler
docker compose up -d

# Jalankan migrasi & data contoh (Admin, Mitra Roti Hangat Brawijaya, Food Hero, Driver)
docker compose exec app php artisan migrate --seed
```

Akses Web Dashboard & API:
- **Web Dashboard (Inertia React)**: http://localhost:8000 (Login Portal: `mitra@sisarasa.id` / `admin@sisarasa.id`, password `password`)
- **API Health Check**: http://localhost:8000/api/v1/health
- **Contoh Nearby Search**: `http://localhost:8000/api/v1/boxes/nearby?lat=-7.817&lng=112.011&radius=3`

Pengembangan aset frontend Web Dashboard (hot reload Vite):
```bash
cd backend
npm run dev
```

### 2. Menjalankan Mobile App (`frontend/`)

```bash
cd frontend
npx expo start
```

Akun uji mobile (hasil `DatabaseSeeder`):
- **Pembeli (Food Hero)**: `buyer@sisarasa.id` / `password`
- **Kurir Delivery (Driver, mulai Fase 7)**: `driver@sisarasa.id` / `password`

> Catatan konfigurasi `frontend/.env`:
> - Untuk **Web / iOS Simulator**: `EXPO_PUBLIC_API_URL=http://localhost:8000/api/v1`
> - Untuk **Android Emulator**: ubah ke `http://10.0.2.2:8000/api/v1`
> - Untuk **Perangkat Fisik (Expo Go)**: ubah ke `http://<IP_LAN_KOMPUTER>:8000/api/v1`

## Variabel Environment Integrasi Pihak Ketiga (`backend/.env`)

Konfigurasi placeholder sudah disiapkan di `backend/.env.example` dan `backend/config/services.php`:
- `GEMINI_API_KEY`, `GEMINI_MODEL=gemma-4-26b-a4b-it` — Evaluasi foto sampel penjual & klaim kualitas makanan pembeli
- `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY` — Payment Gateway (QRIS, E-Wallet, VA; otomatis *auto-paid* saat kosong di dev)
- `WHATSAPP_GATEWAY_URL`, `WHATSAPP_GATEWAY_TOKEN`, `WHATSAPP_WEBHOOK_SECRET` — WhatsApp Bot stok harian
- `FCM_PROJECT_ID`, `FCM_CREDENTIALS_PATH` — Firebase Cloud Messaging notifikasi radius
- `GOOGLE_MAPS_API_KEY` — Cadangan layanan geospasial (peta utama memakai OpenStreetMap + `Leaflet.js`)

## Pengujian & Verifikasi

```bash
# Backend tests & TypeScript check
docker compose exec app php artisan test
cd backend && npm run typecheck

# Frontend TypeScript check
cd frontend && npx tsc --noEmit
```
