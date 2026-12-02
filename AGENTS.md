# SisaRasa Engineering & Git Workflow Rules

Aturan ini berlaku otomatis untuk setiap pengembangan fitur, perbaikan bug, maupun pembaruan dokumentasi di repository **SisaRasa**.

## 1. Struktur Branch (Trunk-Based Development)

```text
main (selalu deployable, clean state)
 ├── feature/fase-5-logo-gemma4        (logo sisarasa.png & Gemma 4 26B)
 ├── feature/fase-6-box-sample-ai      (foto sampel penjual & slider harga)
 ├── feature/fase-7-delivery-backend   (ongkir, role driver & tracking API)
 ├── feature/fase-8-leaflet-3d-driver  (Leaflet 3D open-source & UI driver)
 ├── feature/fase-9-stitch-ui-parity   (penyelarasan UI/UX Stitch)
 └── fix/<ringkas-masalah>             (perbaikan bug terisolasi)
```

- **Selalu branch dari `main`**: jangan mengerjakan fitur baru langsung di `main` setelah baseline `v0.1.0`.
- **Penamaan branch**: `feature/<topik>`, `fix/<topik>`, `refactor/<topik>`, `chore/<topik>`, atau `docs/<topik>`.
- **Hapus branch setelah merge** ke `main` agar tidak menumpuk branch usang.
- **Paralel backend & frontend**: gunakan `git worktree` (mis. `git worktree add ../sisarasa-api feature/fase-2-api`) bila backend dan frontend dikembangkan paralel.
- **Aset Logo & Peta Open-Source**: Selalu turunkan aset logo dari `sisarasa.png` di root repository. Simpan ikon 3D peta Leaflet (lisensi MIT/CC0) secara lokal di `backend/public/images/map/` dan `frontend/assets/map/`—hindari hotlink URL gambar pihak ketiga yang rawan putus.

## 2. Pola Kerja & Pemecahan Commit (Atomic Commits)

Ikuti siklus *Save Point* per potongan kecil (*slice*) yang bisa diuji:

```text
Implement slice -> Test & Typecheck -> Verify diff -> Atomic commit -> Slice berikutnya
```

- **Satu commit = satu tanggung jawab logis** (target ~100–300 baris; pecah jika melebihi ~1000 baris).
- **Pisahkan concern**: jangan mencampur `refactor`, `feat`, `test`, `chore`, dan `docs` dalam satu commit.
- **Format pesan commit**:
  ```text
  <type>(<scope>): <ringkasan singkat imperatif>

  <opsional: jelaskan MENGAPA perubahan ini dibuat, bukan sekadar isi diff>
  ```
  - `type`: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`
  - `scope`: `repo`, `tooling`, `backend`, `database`, `backend-portal`, `api`, `mobile`, `workflow`

## 3. Urutan Pemecahan Commit per Fitur Baru

Saat mengerjakan Fase 2, 3, 4, atau fitur baru lainnya, pecah perubahan ke sub-commit berurutan:
1. `feat(database): ...` (migrasi, model, atau factory baru jika ada)
2. `feat(api): ...` / `feat(backend-portal): ...` (service & controller backend)
3. `test(backend): ...` (feature/unit test yang memverifikasi perubahan backend)
4. `feat(mobile): ...` (update tipe/API client di `frontend/src/services/` lalu layar/komponen)
5. `docs(workflow): ...` (centang checklist `ROADMAP.md` & catat dampak user di `CHANGELOG.md`)

## 4. Pre-Commit Hygiene (Wajib Sebelum `git commit`)

1. Cek diff ter-stage dan pastikan tidak ada file rahasia/build artifact (`.env`, `node_modules/`, `vendor/`, `dist/`, `public/build/`):
   ```bash
   git diff --staged --stat
   git diff --staged -i -G'password|secret|api_key|token' --name-only
   ```
2. Jalankan verifikasi sesuai bagian yang diubah:
   - Backend: `docker compose exec app php artisan test` dan `cd backend && npm run typecheck`
   - Frontend: `cd frontend && npx tsc --noEmit`
3. Untuk rilis versi baru ke `main`, perbarui [CHANGELOG.md](./CHANGELOG.md) dengan format Keep a Changelog dan buat annotated tag semver (`git tag -a vX.Y.Z -m "..."`).
