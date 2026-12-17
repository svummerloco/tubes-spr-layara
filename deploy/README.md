# Deploy Layara (Vercel, gratis, tanpa kartu)

Frontend dan backend sama-sama jalan di **Vercel Hobby** (gratis, tidak minta kartu), sebagai dua
project terpisah di akun `svummerloco`:

| Project | Folder | URL |
| --- | --- | --- |
| `layara` (Vite + React) | `frontend/` | https://layara.vercel.app |
| `layara-api` (FastAPI, Python 3.12) | `backend/` | https://layara-api.vercel.app |

Kenapa bukan host lain: Render dan Koyeb minta kartu untuk verifikasi, dan Space Docker/Gradio CPU di
Hugging Face sekarang butuh PRO.

## Backend (`backend/`)

- Entrypoint Vercel: `backend/index.py` (mengimpor `app.main:app`). Lokal tetap `uvicorn app.main:app`.
- `backend/vercel.json`: preset `fastapi`, region `sin1` (Singapura). `backend/.vercelignore` membuang
  `.env`, `data/`, model, dan tes dari bundle.
- Model (`models/cluster_cf.joblib`) dan CSV hasil cleaning di-gitignore. Saat cold start `index.py`
  mengunduhnya dari dataset **privat** Hugging Face `addiht/layara-data` ke `/tmp/layara` (satu-satunya
  folder yang boleh ditulis), memakai token *read* di env `HF_TOKEN`. Token tidak pernah dicetak.
- Cold start pertama ±10–15 detik (unduh aset + muat model); request berikutnya cepat.
- Health check: `/api/health`, dokumentasi endpoint: `/docs`.

Environment project `layara-api` (Production):

| Nama | Jenis | Isi |
| --- | --- | --- |
| `TMDB_API_KEY` | sensitive | API key TMDB |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_DB_URL` | sensitive | koneksi Supabase |
| `HF_TOKEN` | sensitive | token Hugging Face read-only (`HF_READ_TOKEN` di `backend/.env`) |
| `HF_DATA_REPO` | biasa | `addiht/layara-data` |
| `FRONTEND_ORIGIN` | biasa | `https://layara.vercel.app` (pisah koma kalau lebih dari satu) |

Setelah melatih ulang model, unggah lagi ke dataset lalu redeploy backend:

```powershell
hf upload addiht/layara-data backend/models/cluster_cf.joblib models/cluster_cf.joblib --repo-type dataset
hf upload addiht/layara-data backend/data/processed data/processed --repo-type dataset --include "ratings_clean.csv" --include "links_clean.csv" --include "movies_metadata_clean.csv"
```

## Frontend (`frontend/`)

Env `VITE_API_URL=https://layara-api.vercel.app` (tanpa `/` di akhir), dibaca saat build.

## Redeploy

Project belum disambungkan ke GitHub, jadi deploy lewat Vercel CLI dari masing-masing folder:

```powershell
cd backend; vercel deploy --prod
```

```powershell
cd frontend; vercel deploy --prod
```
