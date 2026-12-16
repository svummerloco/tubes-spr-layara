# Folder `reports/`

Diisi otomatis oleh `python -m app.recommender.clean` (file `cleaning_*`) dan
`python -m app.recommender.train` (sisanya). Setiap tabel disimpan dua kali:
`.csv` untuk diolah (Excel/grafik) dan `.md` untuk ditempel langsung ke laporan.

| File | Isi | Bagian laporan |
|---|---|---|
| `cleaning_log.md` | Langkah cleaning bernomor + baris sebelum/dibuang/sesudah | Tahapan program: pra-pemrosesan |
| `cleaning_steps.csv/.md` | Tabel ringkas tiap langkah cleaning | Tahapan program: pra-pemrosesan |
| `cleaning_missing_values.csv/.md` | Jumlah nilai kosong per kolom di data mentah | Penjelasan data |
| `cleaning_summary.json` | Total baris mentah vs bersih, jumlah user/film | Penjelasan data |
| `cleaning_dropped_rows.csv` | Setiap baris yang dibuang + alasannya + nomor baris di CSV asli | Lampiran |
| `run_log.md` | Tahapan program bernomor, waktu, dan output tiap langkah | Tahapan penting program |
| `dataset_stats.json` | Jumlah user/item/rating, sparsity, distribusi rating | Penjelasan data |
| `tuning_n_clusters.csv/.md` | Rata-rata metrik CV untuk tiap jumlah cluster | Analisis pengujian (pemilihan parameter) |
| `cv_per_fold.csv/.md` | Nilai setiap metrik di setiap fold, model vs baseline | Lampiran / analisis variasi antar fold |
| `cv_summary.csv/.md` | Rata-rata ± std tiap metrik, model vs baseline | **Tabel utama hasil pengujian** |
| `metrics.json` | Ringkasan yang sama, dibaca UI (`/api/metrics`) | – |
| `cluster_sizes.csv/.md` | Jumlah user per cluster pada model final | Penjelasan model |
| `contoh_rekomendasi.csv/.md` | Contoh top-K untuk satu user | Contoh hasil |

Hasil di folder ini sebaiknya ikut di-commit supaya angka di laporan bisa ditelusuri ulang.
