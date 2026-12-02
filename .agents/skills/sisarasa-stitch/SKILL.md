---
name: sisarasa-stitch
description: >-
  Use this skill when working with Google Stitch MCP in the SisaRasa project
  to inspect, generate, edit, or download UI designs and convert them into
  Laravel Inertia React (backend/) or Expo React Native (frontend/) code.
---

# SisaRasa Stitch MCP Workflow

Project SisaRasa terhubung ke project Google Stitch **Sisarasa Minimalist Earth Logo** (`projects/13011924737019683193`) dengan design system **Sisarasa Warm Artisan** (`assets/d49673a18f014aefae9014feb4625b88`) yang disinkronkan ke [DESIGN.md](../../../DESIGN.md).

Lihat daftar ID project, design system, dan seluruh layar/logo aktif pada [references/screens.md](./references/screens.md).

## 1. Mengambil Layar & Screenshot dari Stitch

1. Panggil `list_screens` dengan `projectId: "13011924737019683193"` (tanpa prefix `projects/`) untuk melihat layar terbaru.
2. Untuk mengambil kode HTML atau gambar screenshot, panggil `download_file` menggunakan `name` dari `htmlCode.name` atau `screenshot.name` (format `projects/13011924737019683193/screens/<screen_id>/fileEntries/html` atau `.../screenshot`).
   - Jangan mengambil `downloadUrl` secara langsung via HTTP/curl karena memerlukan kredensial dan mengembalikan wrapper JSON.

## 2. Membuat atau Mengubah Layar Baru

1. Selalu sertakan `projectId: "13011924737019683193"` dan `designSystem: "assets/d49673a18f014aefae9014feb4625b88"` saat memanggil `generate_screen_from_text` agar konsisten dengan tema **Sisarasa Warm Artisan**.
2. Pilih `deviceType` sesuai target:
   - `"DESKTOP"` untuk Web Dashboard Admin & Mitra UMKM (`backend/`).
   - `"MOBILE"` untuk Mobile App Food Hero (`frontend/`).
3. Cantumkan konteks domain SisaRasa yang akurat di prompt:
   - Diskon Surprise Box 50%–70%, status halal (`Verified Halal`, `Muslim-Friendly`, `Non-Halal`), Self-Pickup QR Code, Digital Food Safety Timestamp, lokasi Kota Kediri & sekitarnya, WhatsApp Bot stok 19.30 WIB, dan review klaim kualitas Gemini Vision AI.
4. Gunakan `edit_screens` untuk revisi terarah pada screen ID tertentu, atau `generate_variants` (1–5 varian) untuk eksplorasi layout/warna.
5. **Penanganan timeout**: Jika `generate_screen_from_text` atau `generate_variants` timeout, jangan langsung retry—panggil `get_screen` setiap 30 detik (maksimal 10 kali) karena proses generasi di server mungkin tetap berjalan.

## 3. Sinkronisasi Ulang `DESIGN.md` ke Stitch

Jika [DESIGN.md](../../../DESIGN.md) di repository diubah:

1. Encode file menjadi base64 satu baris: `base64 -w 0 DESIGN.md`
2. Panggil `upload_design_md` (`projectId`, `designMdBase64`).
3. Segera panggil `create_design_system_from_design_md` setelahnya, lalu terapkan ke layar target dengan `apply_design_system`.

## 4. Konversi Output Stitch ke Codebase SisaRasa

### A. Web Dashboard (`backend/` — Laravel 13 + Inertia + React 19 + Tailwind CSS v4)
- Petakan token warna & tipografi dari `DESIGN.md` / HTML Stitch (`Plus Jakarta Sans`, `#9E432A`, `#7F2C15`, `#4F653E`, `#FFF8F5`, dll.) ke `@theme` di `backend/resources/css/app.css`.
- Konversi HTML hasil `download_file` menjadi komponen `.tsx` di `backend/resources/js/Pages/`:
  - Pertahankan struktur grid, proporsi kartu, warna surface, dan spacing presisi dari HTML & screenshot Stitch (simpan referensi unduhan bila perlu di `.agents/skills/sisarasa-stitch/references/snapshots/`).
  - Ganti `<script src="https://cdn.tailwindcss.com">` dan inline `<script>`/event handler DOM menjadi state React + props typed Inertia (`@inertiajs/react`).
  - Ganti icon `material-symbols-outlined` menjadi ikon `lucide-react` yang sudah terpasang di `backend/package.json`.
  - Gunakan aset logo resmi `/images/sisarasa-logo.png` (diturunkan dari root `sisarasa.png`).
  - Pastikan setiap halaman tetap terhubung ke route di `backend/routes/web.php` tanpa mematahkan kontrak props dari Laravel.

### B. Mobile App (`frontend/` — Expo SDK 58 + React Native + Expo Router)
- Gunakan HTML dan screenshot Stitch sebagai blueprint visual ("plek ketiplek"), lalu implementasikan dengan komponen native (`View`, `Text`, `Pressable`, `ScrollView`, `StyleSheet`) di `frontend/src/app/`.
- Muat tipografi `Plus Jakarta Sans` via `expo-font` agar cocok dengan desain Stitch, dan gunakan aset logo dari `sisarasa.png` pada header serta splash screen.
- Simpan dan gunakan token warna/jarak secara terpusat di `frontend/src/constants/theme.ts` (pertahankan dukungan `light` dan `dark` via `useColorScheme()`).
- Pertahankan kontrak tipe data pada `frontend/src/types/sisarasa.ts`.

## 5. Verifikasi Wajib

Setelah mengadaptasi UI ke kode project, jalankan pemeriksaan berikut:

```bash
# Backend Web Dashboard
cd backend && npm run typecheck && npm run build

# Mobile App
cd frontend && npx tsc --noEmit && npm run lint
```

Jika Docker Compose backend aktif, jalankan juga:

```bash
docker compose exec app php artisan test
```
