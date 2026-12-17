# Deploy backend Layara ke Render

Backend FastAPI jalan di **Render free web service** (runtime Docker, `deploy/render/Dockerfile`,
blueprint `render.yaml` di root). Frontend di Vercel.

- Port: Render memberi env `PORT` (default 10000); container mendengarkan di situ.
- Health check: `/api/health`. Dokumentasi endpoint: `/docs`.
- Plan free tidur setelah ~15 menit tanpa request; request pertama berikutnya butuh ±1 menit.

## Model dan data

`backend/models/` dan `backend/data/processed/` di-gitignore, jadi tidak ikut build dari GitHub.
File itu disimpan di dataset **privat** Hugging Face `addiht/layara-data` (gratis) dan diunduh oleh
`fetch_assets.py` saat container start, memakai secret `HF_TOKEN` (token *read*).

Setelah melatih ulang model, unggah lagi:

```powershell
hf upload addiht/layara-data backend/models/cluster_cf.joblib models/cluster_cf.joblib --repo-type dataset
hf upload addiht/layara-data backend/data/processed data/processed --repo-type dataset --include "ratings_clean.csv" --include "links_clean.csv" --include "movies_metadata_clean.csv"
```

lalu *Manual Deploy → Restart service* di Render.

## Environment di Render

| Nama | Jenis | Isi |
| --- | --- | --- |
| `TMDB_API_KEY` | secret | API key TMDB |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_DB_URL` | secret | koneksi Supabase |
| `HF_TOKEN` | secret | token Hugging Face read-only untuk dataset di atas |
| `HF_DATA_REPO` | biasa | `addiht/layara-data` |
| `FRONTEND_ORIGIN` | biasa | URL Vercel, mis. `https://layara.vercel.app` (pisah koma kalau lebih dari satu) |

Nilai secret tidak pernah ditulis di repo; isi di *Environment* service Render.

## Frontend (Vercel)

Root directory `frontend/`, env `VITE_API_URL=https://<service>.onrender.com` (tanpa `/` di akhir).
