# Layara

Rekomendasi film dengan **model-based collaborative filtering berbasis clustering (KMeans)**,
bukan matrix factorization. Tugas mata kuliah Sistem Rekomendasi.

```
backend/    FastAPI + scikit-learn (model, evaluasi CV, API)
frontend/   React + Vite + Tailwind (input user ID -> rekomendasi)
supabase/   schema.sql (tabel movies & ratings, RLS read-only)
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
pytest
uvicorn app.main:app --reload        # http://localhost:8000/docs
```

## 3. Supabase (opsional, untuk riwayat rating)

1. Jalankan `supabase/schema.sql` di SQL Editor.
2. `python -m app.recommender.export_supabase` → impor `backend/data/processed/movies.csv` lalu
   `ratings.csv` lewat Table Editor.
3. Isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di `backend/.env`. Tanpa ini backend membaca CSV lokal.

## 4. Frontend

```powershell
cd frontend
npm install
npm run dev                           # http://localhost:5173
```

## Hasil untuk laporan

Semua metrik dan tahapan program tersimpan di `backend/reports/` (lihat `backend/reports/README.md`).
Draf laporan: `docs/laporan/kerangka_laporan.md`.

## Rahasia

`TMDB_API_KEY` dan key Supabase hanya ada di `backend/.env`, yang masuk `.gitignore`. Jangan
menaruh key di kode atau di `frontend/`.
