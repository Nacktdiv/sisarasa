# SisaRasa — Platform Penyelamatan Pangan (Food Rescue) Indonesia

**SisaRasa** adalah platform *food rescue* berarsitektur monorepo yang menghubungkan mitra kuliner UMKM (bakery, kafe, restoran) dengan konsumen (*Food Hero*) dan kurir (*Driver*) melalui konsep **Surprise Box** berharga hemat 50%–70%, didukung verifikasi kualitas berbasis Vision AI (`gemma-4-26b-a4b-it`), QR *self-pickup*, serta pelacakan pengantaran *live* menggunakan peta `Leaflet.js`.

## Struktur Project

```text
sisarasa/
├── backend/                     # Laravel 13 + Sanctum REST API + Inertia.js (React 19 + Tailwind v4)
│   ├── app/                     # Domain models, controllers API v1 & portal web, Vision AI client
│   ├── database/                # Migrasi PostGIS & seeder akun uji (Admin, Mitra, Buyer, Driver)
│   ├── resources/js/            # Web Dashboard Admin, Mitra & Kasir
│   ├── .env.example             # Template environment lokal
│   └── .env.production.example  # Template environment produksi (tanpa rahasia)
├── frontend/                    # Mobile App Pembeli & Kurir (Expo SDK 58 + Expo Router + NativeWind v5)
│   ├── src/app/                 # Tab Beranda, Pesanan, Profil, Checkout, Tracking, & Workspace Driver
│   ├── eas.json                 # Profil EAS Build (development, preview APK, production)
│   ├── .env.example             # Template environment lokal Expo
│   └── .env.production.example  # Template environment produksi Expo
└── docker-compose.yml           # PostGIS 16, Redis 7, PHP 8.3 FPM, Nginx, Queue Worker, Scheduler
```

## Tech Stack

- **Backend & Web Portal (`backend/`)**: Laravel 13 (PHP 8.3), Laravel Sanctum, Inertia.js + React 19 + TypeScript + Tailwind CSS v4.
- **Database & Cache**: PostgreSQL 16 + PostGIS (`postgis/postgis:16-3.4` dengan `ST_DWithin`, fallback Haversine untuk non-PostGIS) dan Redis 7.
- **Vision AI**: Google Gemini REST API (`gemma-4-26b-a4b-it`) untuk audit foto sampel makanan harian penjual dan verifikasi klaim kualitas pembeli.
- **Mobile App (`frontend/`)**: React Native (Expo SDK 58, TypeScript, Expo Router), `expo-location`, `expo-camera`, `expo-secure-store`, `react-native-qrcode-svg`, `react-native-webview` (`Leaflet.js`).

## Pengembangan Lokal

### 1. Backend & Database (Docker)

```bash
cp backend/.env.example backend/.env
docker compose up -d --build
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate --seed
docker compose exec app php artisan storage:link
```

Akses lokal:
- **Web Portal (Inertia React)**: `http://localhost:8000` (Mitra: `mitra@sisarasa.id`, Admin: `admin@sisarasa.id`, password: `password`)
- **API Health Check**: `http://localhost:8000/api/v1/health`

Hot reload aset Web Portal:
```bash
cd backend && npm install && npm run dev
```

### 2. Mobile App (`frontend/`)

```bash
cd frontend
cp .env.example .env
npm install
npx expo start
```

Akun uji mobile (hasil `DatabaseSeeder`):
- **Pembeli (Food Hero)**: `buyer@sisarasa.id` / `password`
- **Kurir (Driver)**: `driver@sisarasa.id` / `password`

> **Catatan `EXPO_PUBLIC_API_URL` di `frontend/.env`**:
> - **Web / iOS Simulator**: `http://localhost:8000/api/v1`
> - **Android Emulator**: `http://10.0.2.2:8000/api/v1`
> - **Perangkat Fisik (Expo Go)**: `http://<IP_LAN_KOMPUTER>:8000/api/v1`

## Deploy Produksi (Docker Compose / VPS / Coolify)

> **Keamanan**: Jangan pernah meng-commit `.env`, password database asli, atau API key ke GitHub. Gunakan `.env.production.example` sebagai acuan, lalu generate kredensial langsung di server.

### 1. Siapkan Environment Backend di Server

```bash
git clone <URL_REPO_GITHUB> sisarasa && cd sisarasa
cp backend/.env.production.example backend/.env
```

Generate password database yang kuat langsung di server dan masukkan ke `DB_PASSWORD` di `backend/.env`:
```bash
openssl rand -base64 24
```

Pastikan variabel berikut di `backend/.env` sudah terisi:
- `APP_URL=https://api.domainanda.com`
- `DB_PASSWORD=<hasil_openssl_di_atas>`
- `GEMINI_API_KEY`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY` (opsional saat demo)

### 2. Jalankan Stack Docker & Build Portal

```bash
docker compose up -d --build
docker compose exec app composer install --no-dev --optimize-autoloader
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate --force
docker compose exec app php artisan storage:link
cd backend && npm ci && npm run build && cd ..
docker compose exec app php artisan optimize
```

Pasang reverse proxy HTTPS (**Caddy**, **Nginx + Certbot**, atau **Cloudflare Tunnel**) menuju port `8000` (`sisarasa-nginx`), lalu verifikasi:
```bash
curl https://api.domainanda.com/api/v1/health
```

### 3. Build Mobile App (Expo EAS Build)

Siapkan `frontend/.env` dari template produksi:
```bash
cd frontend
cp .env.production.example .env
# Edit EXPO_PUBLIC_API_URL=https://api.domainanda.com/api/v1
```

Lalu jalankan EAS Build (konfigurasi tersedia di [frontend/eas.json](./frontend/eas.json)):
```bash
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

## Pengujian & Verifikasi

```bash
# Backend tests & TypeScript check
docker compose exec -T app php artisan test
cd backend && npm run typecheck

# Frontend Expo SDK & TypeScript check
cd frontend && npx expo install --check && npx tsc --noEmit
```
