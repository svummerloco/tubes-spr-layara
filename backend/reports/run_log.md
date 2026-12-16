# Log Pipeline Layara (ClusterCF)

Dijalankan: 2026-12-17 00:03:21

## Langkah 1: Memuat dataset bersih

_t = 0.3 detik_

Membaca `ratings_clean.csv`, hasil tahap cleaning (`python -m app.recommender.clean`, detail di `reports/cleaning_log.md`), lalu mengganti nama kolom ke `user_id`, `item_id`, `rating`.


| Item | Nilai |
|---|---|
| jumlah_rating | 100004 |
| jumlah_user | 671 |
| jumlah_item | 9066 |
| sparsity_persen | 98.356 |
| rating_min | 0.5 |
| rating_max | 5.0 |
| rating_rata2 | 3.5436 |
| rating_per_user_min_median_max | [20, 71.0, 2391] |
| rating_per_item_min_median_max | [1, 3.0, 341] |

**Distribusi rating**

| rating | jumlah |
|---|---|
| 0.5 | 1101 |
| 1.0 | 3326 |
| 1.5 | 1687 |
| 2.0 | 7271 |
| 2.5 | 4449 |
| 3.0 | 20064 |
| 3.5 | 10538 |
| 4.0 | 28750 |
| 4.5 | 7723 |
| 5.0 | 15095 |

## Langkah 2: Tuning hyperparameter (jumlah cluster)

_t = 19.3 detik_

Setiap kandidat jumlah cluster diuji dengan 5-fold cross validation. Dipilih yang RMSE rata-ratanya paling kecil.


| Item | Nilai |
|---|---|
| kandidat | [5, 10, 20, 40] |
| terpilih (n_clusters) | 5 |

**Rata-rata metrik CV per jumlah cluster**

| n_clusters | RMSE | MAE | Precision@10 | Recall@10 | NDCG@10 |
|---|---|---|---|---|---|
| 5 | 0.9132 | 0.7010 | 0.0668 | 0.0556 | 0.0906 |
| 10 | 0.9189 | 0.7062 | 0.0713 | 0.0637 | 0.0973 |
| 20 | 0.9265 | 0.7135 | 0.0732 | 0.0637 | 0.1018 |
| 40 | 0.9331 | 0.7207 | 0.0728 | 0.0619 | 0.0978 |

## Langkah 3: Evaluasi 5-fold cross validation

_t = 19.4 detik_

Metrik: RMSE, MAE (prediksi rating), Precision@10, Recall@10, NDCG@10 (ranking; item relevan = rating uji >= 4.0). Nilai = rata-rata ± std antar fold.

**Ringkasan cross validation**

| model | RMSE | MAE | Precision@10 | Recall@10 | NDCG@10 |
|---|---|---|---|---|---|
| ClusterCF (KMeans) | 0.9132 ± 0.0052 | 0.7010 ± 0.0037 | 0.0668 ± 0.0051 | 0.0556 ± 0.0066 | 0.0906 ± 0.0118 |
| Baseline: Global Mean | 1.0581 ± 0.0045 | 0.8498 ± 0.0038 | - | - | - |
| Baseline: User Mean | 0.9633 ± 0.0045 | 0.7504 ± 0.0038 | - | - | - |
| Baseline: Popularitas | - | - | 0.0876 ± 0.0031 | 0.0719 ± 0.0064 | 0.1136 ± 0.0076 |

## Langkah 4: Training model final

_t = 19.6 detik_

KMeans dilatih ulang pada seluruh data dengan jumlah cluster terpilih, lalu dihitung deviasi rating tiap item per cluster (dengan shrinkage).


| Item | Nilai |
|---|---|
| n_clusters | 5 |
| inertia KMeans | 642.3092 |
| item yang punya tmdbId | 9053 / 9066 |

## Langkah 5: Menyimpan model & contoh rekomendasi

_t = 19.7 detik_

Model disimpan ke `cluster_cf.joblib` (joblib) dan dimuat oleh API saat start.


| Item | Nilai |
|---|---|
| contoh user_id | 1 |
| cluster user | 3 |

**Top-10 untuk user 1**

| rank | item_id | prediksi_rating |
|---|---|---|
| 1 | 735 | 3.2021 |
| 2 | 1194 | 3.1962 |
| 3 | 2804 | 3.1614 |
| 4 | 5114 | 3.1576 |
| 5 | 390 | 3.1538 |
| 6 | 116797 | 3.1490 |
| 7 | 2599 | 3.1367 |
| 8 | 1060 | 3.1323 |
| 9 | 969 | 3.1158 |
| 10 | 246 | 3.1090 |
