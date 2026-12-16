# Kerangka Laporan — Layara

> Draf isi laporan PDF. Bagian bertanda **[ISI]** dilengkapi kelompok. Angka diambil dari
> `backend/reports/`, screenshot disimpan di `docs/laporan/screenshots/`.

## 0. Identitas

- Nama kelompok: **[ISI]**
- Anggota: **[ISI nama — NIM]** (satu baris per anggota)
- Link source code: **[ISI link repositori]**

## 1. Penjelasan Aplikasi

Layara adalah aplikasi web yang merekomendasikan film kepada seorang *active user*. Pengguna
memasukkan user ID dari dataset, lalu sistem menampilkan Top-K film yang belum pernah dirating
user tersebut, diurutkan dari prediksi rating tertinggi. Ditampilkan juga film yang paling
disukai user itu sebagai pembanding, serta tabel hasil pengujian model.

- Dataset: *The Movies Dataset* (Kaggle) — `ratings_small.csv` (rating 0.5–5) dan `links_small.csv`
  (pemetaan ke TMDB untuk judul & poster). Statistik: lihat `reports/dataset_stats.json`.
- Teknologi: React + Vite + Tailwind (UI), FastAPI + scikit-learn (API & model),
  Supabase/Postgres (penyimpanan data rating), TMDB API (metadata film).

Screenshot: halaman awal, hasil rekomendasi, tabel metrik. **[ISI]**

## 2. Metode: Cluster-based Collaborative Filtering (KMeans)

### Alasan pemilihan metode

Ketentuan tugas meminta model-based CF **selain** matrix factorization. Kami memilih CF berbasis
clustering karena:

1. **Model-based murni.** Pola rating dipelajari sekali saat training menjadi model ringkas
   (centroid KMeans + profil rating tiap cluster). Saat prediksi tidak perlu lagi menghitung
   kemiripan ke semua user seperti pada memory-based KNN.
2. **Tidak memakai faktorisasi.** Tidak ada dekomposisi matriks menjadi faktor laten (SVD/ALS/NMF).
3. **Cocok untuk data yang sangat sparse.** Rating anggota satu cluster dirata-ratakan, jadi
   prediksi item tetap bisa dibuat walau user sendiri hanya merating sedikit film.
4. **Mudah dijelaskan.** Setiap cluster bisa dibaca sebagai "kelompok selera".
5. **Bisa menangani user baru** dengan *fold-in*: vektor rating user baru cukup di-`predict` ke
   cluster terdekat tanpa melatih ulang.

Kelemahan yang diantisipasi: personalisasi lebih kasar karena satu user hanya masuk satu cluster,
dan hasil bergantung pada jumlah cluster. Jumlah cluster dipilih lewat cross validation.

### Formulasi

1. Matriks rating user × item `R` (sparse).
2. Centering: `r'_ui = r_ui − μ_u` (hanya entri yang dirating), lalu normalisasi L2 per user.
3. KMeans dengan `k` cluster → `c(u)` untuk setiap user.
4. Deviasi item per cluster dengan shrinkage λ:
   `d_c,i = Σ_{u∈c, u merating i} r'_ui / (n_c,i + λ)`.
5. Prediksi: `r̂_ui = clip(μ_u + d_c(u),i , 0.5, 5)`.
6. Rekomendasi: Top-K item dengan `r̂_ui` tertinggi yang belum dirating user.

## 3. Tahapan Penting Program

Ambil dari `reports/run_log.md` (sudah bernomor). Untuk setiap langkah tampilkan potongan kode dan
screenshot output terminal. **[ISI screenshot]**

1. Cleaning data mentah — `app/recommender/clean.py` (cek nilai kosong, nilai bukan angka, validasi
   userId/movieId/rating/timestamp, duplikat, kecocokan movieId antara ratings dan links). Tempel
   `reports/cleaning_steps.md` (baris sebelum/dibuang/sesudah) dan `reports/cleaning_missing_values.md`.
   File asli tidak diubah; hasil bersih di `backend/data/processed/`.
1b. Memuat data bersih — `app/recommender/data.py`
2. Tuning jumlah cluster dengan CV — `app/recommender/train.py`
3. Evaluasi 5-fold CV — `app/recommender/evaluate.py`
4. Training model final — `ClusterCF.fit` di `app/recommender/model.py`
5. Menyimpan model & melayani API — `app/main.py`
6. Antarmuka: input user ID → rekomendasi — `frontend/src/App.tsx`

## 4. Pengujian

### Skema

- **5-fold cross validation** (`sklearn.model_selection.KFold`, shuffle, seed 42) pada baris rating.
  Di setiap fold model dilatih pada 80% data lalu diuji pada 20% sisanya.
- Metrik (semuanya di-cross-validate):
  - **RMSE** dan **MAE** — galat prediksi rating.
  - **Precision@10**, **Recall@10**, **NDCG@10** — kualitas daftar rekomendasi; item dianggap
    relevan jika rating ujinya ≥ 4.0.
- Pembanding: Global Mean, User Mean (untuk RMSE/MAE), dan Popularitas (untuk metrik ranking).

### Hasil

Tempel `reports/cv_summary.md` dan `reports/tuning_n_clusters.md`. **[ISI]**

### Analisis (poin yang perlu dibahas)

- Bandingkan RMSE/MAE ClusterCF dengan baseline User Mean: seberapa besar perbaikannya?
- Bandingkan metrik ranking dengan baseline Popularitas: apakah personalisasi menang? Kalau kalah,
  jelaskan (bias popularitas pada data sparse adalah temuan yang umum).
- Pengaruh jumlah cluster (tabel tuning): terlalu sedikit → terlalu umum; terlalu banyak → cluster
  kecil dan noisy.
- Stabilitas: lihat standar deviasi antar fold (`cv_per_fold.md`).
- Keterbatasan: jumlah cluster dipilih dengan CV yang sama dengan evaluasi akhir, jadi hasilnya
  bisa sedikit optimistis (nested CV atau holdout terpisah bisa jadi pengembangan).

## 5. Kesimpulan **[ISI]**
