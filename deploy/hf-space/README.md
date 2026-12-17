---
title: Layara API
emoji: 🎬
colorFrom: red
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
short_description: Backend FastAPI rekomendasi film Layara (ClusterCF KMeans)
---

# Layara API

Backend FastAPI untuk Layara: rekomendasi film dengan collaborative filtering berbasis clustering (KMeans).
Dokumentasi endpoint: `/docs`. Cek status: `/api/health`.

Secret (`TMDB_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_DB_URL`) dan variabel `FRONTEND_ORIGIN`
diatur di Settings Space, bukan di repo.
