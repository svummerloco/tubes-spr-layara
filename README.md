# Layara

Rekomendasi film dengan **model-based collaborative filtering berbasis clustering (KMeans)**,
bukan matrix factorization. Tugas mata kuliah Sistem Rekomendasi.

```
backend/    FastAPI + scikit-learn (model, evaluasi CV, API)
frontend/   React + Vite + Tailwind (landing, Sign in dengan User ID, beranda ala Netflix + detail film)
supabase/   schema.sql (movies & ratings) dan 002_watch_history_reviews.sql (riwayat tonton & review)
docs/       kerangka laporan PDF + folder screenshot
datasets/   CSV Kaggle (tidak di-commit)
specs/      desain teknis
```

## 1. Dataset

Unduh *The Movies Dataset* dari Kaggle, lalu taruh `ratings_small.csv` dan `links_small.csv` di
folder `datasets/` (di root proyek, sejajar `backend/`). Folder ini di-ignore git; lihat `datasets/README.md`.

## 2. Backend

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
copy .env.example .env      # lalu isi TMDB_API_KEY (dan Supabase kalau dipakai)
python -m app.recommender.clean      # cleaning: datasets/ -> data/processed/ (file asli tidak diubah)
python -m app.recommender.train      # tuning + 5-fold CV + training final -> models/ & reports/
python -m app.services.tmdb_prefetch # sekali saja (~5 menit): cache judul/poster TMDB semua film ke data/cache/
pytest
uvicorn app.main:app --reload        # http://localhost:8000/docs
```

## 3. Supabase (opsional, untuk riwayat rating)

1. Jalankan `supabase/schema.sql` di SQL Editor (membuat tabel `movies` dan `ratings`, RLS baca saja,
   dan `grant select` untuk `anon`).
2. Isi `SUPABASE_DB_URL` (connection string Session pooler) di `backend/.env`, lalu:
   `python -m app.recommender.export_supabase` dan `python -m app.recommender.import_supabase`.
   Impor memakai COPY dalam satu transaksi dan mencocokkan jumlah baris dengan CSV
   (`--replace` untuk mengisi ulang tabel yang sudah berisi).
3. Isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` (publishable key) di `backend/.env`. Backend membaca
   riwayat rating lewat REST API Supabase; kalau Supabase gagal, kosong, atau belum diisi, otomatis
   memakai CSV lokal. Sumber yang dipakai terlihat di field `history_source` respons API.
4. Jalankan `supabase/002_watch_history_reviews.sql` (tabel `watch_history` dan `reviews`). Tombol
   Tonton, rating bintang, dan review ditulis backend lewat `SUPABASE_DB_URL`; tabel ini tidak bisa
   diakses dengan anon key. Kalau Supabase gagal, data disimpan di `backend/data/activity/activity.json`
   dan dikirim ulang otomatis saat Supabase bisa dihubungi lagi (`activity_storage` di `/api/health`).

## 4. Frontend

```powershell
cd frontend
npm install
npm run dev                           # http://localhost:5173
```

## Hasil untuk laporan

Semua metrik dan tahapan program tersimpan di `backend/reports/` (lihat `backend/reports/README.md`).
Draf laporan: `docs/laporan/kerangka_laporan.md`.

## Deploy

Backend ke Render (free, Docker) lewat `render.yaml` dan `deploy/render/`; frontend ke Vercel
(root `frontend/`, env `VITE_API_URL`). Langkah lengkap: `deploy/render/README.md`.

## Rahasia

`TMDB_API_KEY` dan key Supabase hanya ada di `backend/.env`, yang masuk `.gitignore`. Jangan
menaruh key di kode atau di `frontend/`.
