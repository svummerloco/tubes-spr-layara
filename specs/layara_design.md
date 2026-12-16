# Layara — Desain Teknis

Aplikasi rekomendasi film. Pengguna memasukkan **user ID dari dataset** (active user), lalu sistem
menampilkan Top-K film yang direkomendasikan oleh **model-based collaborative filtering berbasis
clustering (KMeans)**, yang bukan matrix factorization. Alasan pemilihan metode dan formulasinya
ada di `docs/laporan/kerangka_laporan.md` bagian 2.

## Arsitektur

```
frontend (React + Vite + Tailwind)  — tidak memegang secret apa pun
   │  GET /api/...   (proxy Vite -> http://localhost:8000)
   ▼
backend (FastAPI + scikit-learn)
   ├─ model ClusterCF (joblib), dilatih oleh app/recommender/train.py
   ├─ riwayat rating user: Supabase (REST + anon key, RLS read-only) atau CSV lokal
   └─ metadata film: TMDB (key hanya di backend/.env)
   ▼
Supabase (Postgres): tabel movies, ratings — dataset Kaggle, hanya bisa dibaca publik
```

## Endpoint

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/health` | status model, TMDB, Supabase |
| GET | `/api/users/meta` | rentang & contoh user ID valid |
| GET | `/api/users/{user_id}/recommendations?k=10` | Top-K + riwayat rating user |
| GET | `/api/metrics` | ringkasan cross validation terakhir |

## Pengujian

5-fold CV untuk RMSE, MAE, Precision@K, Recall@K, NDCG@K, dibandingkan dengan baseline Global Mean,
User Mean, dan Popularitas. Jumlah cluster di-tuning dengan CV. Semua hasil masuk `backend/reports/`.

## Kriteria penerimaan

- `python -m app.recommender.train` menghasilkan model + seluruh file di `reports/`.
- `pytest` lulus (data sintetis, tanpa dataset Kaggle).
- UI: user ID valid → Top-K film tanpa film yang sudah dirating user; user ID tidak dikenal → pesan 404
  yang jelas; input bukan angka ditolak di klien dan di server.

## Keamanan

- `TMDB_API_KEY` dan konfigurasi Supabase dibaca dari `backend/.env` (masuk `.gitignore`), tidak ada di kode.
- Frontend tidak memegang key; TMDB dipanggil lewat backend. URL TMDB (berisi key v3) tidak di-log.
- Supabase diakses dengan anon key; RLS hanya mengizinkan `select`, jadi data tidak bisa diubah lewat API.
- Validasi: `user_id` > 0 dan `k` 1–50 (FastAPI); regex angka di klien; filter PostgREST memakai `int()`.
- CORS hanya untuk `FRONTEND_ORIGIN`, method GET.
- Output ke UI dirender React sebagai teks (tidak ada `dangerouslySetInnerHTML`).
