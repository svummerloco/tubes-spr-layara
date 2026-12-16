"""Pipeline lengkap: data -> tuning (CV) -> evaluasi akhir (CV) -> training final -> simpan model.

Jalankan dari folder backend/, SETELAH cleaning:
    python -m app.recommender.clean      # datasets/ (mentah) -> data/processed/ (bersih)
    python -m app.recommender.train
    python -m app.recommender.train --ratings data/processed/ratings_clean.csv --links data/processed/links_clean.csv
    python -m app.recommender.train --clusters 20 --skip-tuning   # lebih cepat

Semua hasil masuk ke backend/reports/ (lihat reports/README.md).
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from app.config import settings
from app.recommender.data import DEFAULT_LINKS, DEFAULT_RATINGS, describe, load_ratings, load_tmdb_map
from app.recommender.evaluate import cross_validate, summarize
from app.recommender.model import ClusterCF
from app.recommender.report import StepLog, save_json, save_table


def main() -> None:
    p = argparse.ArgumentParser(description="Latih & evaluasi ClusterCF (Layara)")
    p.add_argument("--ratings", type=Path, default=DEFAULT_RATINGS)
    p.add_argument("--links", type=Path, default=DEFAULT_LINKS)
    p.add_argument("--clusters", type=int, nargs="+", default=[5, 10, 20, 40],
                   help="Kandidat jumlah cluster untuk tuning")
    p.add_argument("--skip-tuning", action="store_true", help="Pakai nilai --clusters pertama saja")
    p.add_argument("--folds", type=int, default=5)
    p.add_argument("--k", type=int, default=10, help="K untuk Precision/Recall/NDCG@K")
    p.add_argument("--threshold", type=float, default=4.0, help="Rating minimal agar item dianggap relevan")
    p.add_argument("--seed", type=int, default=42)
    args = p.parse_args()

    log = StepLog("Log Pipeline Layara (ClusterCF)")

    # 1. Data
    ratings = load_ratings(args.ratings)
    stats = describe(ratings)
    save_json("dataset_stats.json", stats)
    log.step(
        "Memuat dataset bersih",
        f"Membaca `{args.ratings.name}`, hasil tahap cleaning (`python -m app.recommender.clean`, "
        "detail di `reports/cleaning_log.md`), lalu mengganti nama kolom ke `user_id`, `item_id`, `rating`.",
        {k: v for k, v in stats.items() if k != "distribusi_rating"},
    )
    log.table(
        pd.DataFrame(list(stats["distribusi_rating"].items()), columns=["rating", "jumlah"]),  # type: ignore[union-attr]
        "Distribusi rating",
    )

    # 2. Tuning jumlah cluster dengan CV
    candidates = args.clusters[:1] if args.skip_tuning else args.clusters
    all_folds = []
    for n in candidates:
        print(f"   CV n_clusters={n} ...")
        all_folds.append(cross_validate(ratings, n, args.folds, args.k, args.threshold, args.seed))
    folds = pd.concat(all_folds, ignore_index=True)
    ours = folds[folds["model"] == "ClusterCF (KMeans)"]
    ndcg_col = f"NDCG@{args.k}"
    tuning = (
        ours.groupby("n_clusters")[["RMSE", "MAE", f"Precision@{args.k}", f"Recall@{args.k}", ndcg_col]]
        .mean().reset_index().round(4)
    )
    best_n = int(tuning.loc[tuning["RMSE"].idxmin(), "n_clusters"])
    save_table("tuning_n_clusters", tuning)
    log.step(
        "Tuning hyperparameter (jumlah cluster)",
        f"Setiap kandidat jumlah cluster diuji dengan {args.folds}-fold cross validation. "
        "Dipilih yang RMSE rata-ratanya paling kecil.",
        {"kandidat": candidates, "terpilih (n_clusters)": best_n},
    )
    log.table(tuning, "Rata-rata metrik CV per jumlah cluster")

    # 3. Hasil CV untuk konfigurasi terpilih, dibandingkan baseline
    best_folds = folds[folds["n_clusters"] == best_n].round(4)
    summary = summarize(best_folds)
    save_table("cv_per_fold", best_folds)
    save_table("cv_summary", summary)
    save_json("metrics.json", {
        "n_clusters": best_n, "folds": args.folds, "k": args.k, "threshold_relevan": args.threshold,
        "ringkasan": summary.to_dict(orient="records"),
    })
    log.step(
        f"Evaluasi {args.folds}-fold cross validation",
        f"Metrik: RMSE, MAE (prediksi rating), Precision@{args.k}, Recall@{args.k}, NDCG@{args.k} "
        f"(ranking; item relevan = rating uji >= {args.threshold}). Nilai = rata-rata ± std antar fold.",
    )
    log.table(summary, "Ringkasan cross validation")

    # 4. Training final pada seluruh data
    model = ClusterCF(n_clusters=best_n, random_state=args.seed).fit(ratings)
    model.tmdb_map = load_tmdb_map(args.links)
    sizes = np.bincount(model.user_clusters)
    cluster_table = pd.DataFrame({"cluster": range(len(sizes)), "jumlah_user": sizes})
    save_table("cluster_sizes", cluster_table)
    log.step(
        "Training model final",
        "KMeans dilatih ulang pada seluruh data dengan jumlah cluster terpilih, lalu dihitung deviasi "
        "rating tiap item per cluster (dengan shrinkage).",
        {
            "n_clusters": best_n,
            "inertia KMeans": round(float(model.kmeans.inertia_), 4) if model.kmeans else "-",
            "item yang punya tmdbId": f"{sum(int(i) in model.tmdb_map for i in model.item_ids)} / {len(model.item_ids)}",
        },
    )

    # 5. Simpan + contoh rekomendasi
    model.save(settings.model_path)
    demo_user = int(model.user_ids[0])
    cluster, recs = model.recommend_for_user(demo_user, args.k)
    demo = pd.DataFrame(recs, columns=["item_id", "prediksi_rating"]).round(4)
    demo.insert(0, "rank", range(1, len(demo) + 1))
    save_table("contoh_rekomendasi", demo)
    log.step(
        "Menyimpan model & contoh rekomendasi",
        f"Model disimpan ke `{settings.model_path.name}` (joblib) dan dimuat oleh API saat start.",
        {"contoh user_id": demo_user, "cluster user": cluster},
    )
    log.table(demo, f"Top-{args.k} untuk user {demo_user}")
    print(f"Selesai. Lihat folder reports/ untuk hasil. Model: {settings.model_path}")


if __name__ == "__main__":
    main()
