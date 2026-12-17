"""Perhitungan ClusterCF langkah demi langkah pada sampel kecil, untuk dashboard laporan.

Model asli memakai 671 user × 9.066 film; tabel sebesar itu tidak bisa dibaca. Di sini algoritma yang sama
dijalankan pada sampel kecil (user paling aktif × film paling sering dirating) dan setiap langkahnya disimpan:
centering, normalisasi, centroid awal, jarak, assign cluster, update centroid, lalu prediksi dan RMSE/MAE
pada rating yang disembunyikan (data uji).

K-Means di sini ditulis manual (algoritma Lloyd) supaya setiap angka antara bisa ditampilkan. Model asli
memakai sklearn KMeans dengan cara kerja yang sama (inisialisasi k-means++ dan beberapa percobaan).
"""

from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from app.services.catalog import Catalog


def _r(x: Any, d: int = 4) -> Any:
    """Bulatkan array/angka ke list Python; NaN menjadi None (tampil sebagai sel kosong)."""
    a = np.asarray(x, dtype=float)
    out = np.round(a, d).astype(object)
    out[np.isnan(a)] = None
    return out.tolist()


def farthest_first(N: np.ndarray, counts: np.ndarray, k: int) -> list[int]:
    """Centroid awal: user dengan rating terbanyak, lalu berulang user yang paling jauh dari centroid terpilih."""
    chosen = [int(np.argmax(counts))]
    while len(chosen) < k:
        d = np.min([((N - N[i]) ** 2).sum(1) for i in chosen], axis=0)
        d[chosen] = -1
        chosen.append(int(np.argmax(d)))
    return chosen


def build_walkthrough(
    ratings: pd.DataFrame,
    catalog: Catalog,
    n_users: int = 30,
    n_items: int = 15,
    k: int = 3,
    shrinkage: float = 5.0,
    seed: int = 42,
    max_iter: int = 10,
) -> dict[str, Any]:
    # ------------------------------------------------------------------ sampel
    items = ratings["item_id"].value_counts().head(n_items).index.tolist()
    sub = ratings[ratings["item_id"].isin(items)]
    active = sub["user_id"].value_counts()
    users = sorted(active.head(n_users).index.tolist())
    full = (
        sub[sub["user_id"].isin(users)]
        .pivot_table(index="user_id", columns="item_id", values="rating")
        .reindex(index=users, columns=items)
    )

    # Data uji: satu rating per user disembunyikan (acak, seed tetap) dan tidak dipakai saat training.
    rng = np.random.default_rng(seed)
    train = full.copy()
    test: list[tuple[int, int, int, float]] = []  # (baris user, kolom film, user_id, rating asli)
    for ui, u in enumerate(users):
        rated = np.flatnonzero(full.loc[u].notna().to_numpy())
        j = int(rng.choice(rated))
        test.append((ui, j, int(u), float(full.iat[ui, j])))
        train.iat[ui, j] = np.nan

    R = train.to_numpy(dtype=float)
    rated_mask = ~np.isnan(R)
    counts = rated_mask.sum(1)

    # ------------------------------------------------------------------ langkah 1–2
    user_mean = np.nanmean(R, axis=1)
    C = np.where(rated_mask, R - user_mean[:, None], 0.0)
    norms = np.linalg.norm(C, axis=1)
    N = C / np.where(norms == 0, 1, norms)[:, None]

    # ------------------------------------------------------------------ langkah 3–5 (K-Means)
    init = farthest_first(N, counts, k)
    centroids = N[init].copy()
    iterations = []
    prev = None
    for it in range(1, max_iter + 1):
        D = ((N[:, None, :] - centroids[None, :, :]) ** 2).sum(axis=2)
        assign = D.argmin(axis=1)
        changed = None if prev is None else int((assign != prev).sum())
        new = np.array([N[assign == c].mean(axis=0) if (assign == c).any() else centroids[c] for c in range(k)])
        iterations.append({
            "iteration": it,
            "centroids_in": _r(centroids),
            "distances": _r(D),
            "assign": assign.tolist(),
            "changed": changed,
            "sizes": np.bincount(assign, minlength=k).tolist(),
            "inertia": round(float(D.min(axis=1).sum()), 4),
            "centroids_out": _r(new),
        })
        centroids = new
        if changed == 0:
            break
        prev = assign
    final = assign
    converged = iterations[-1]["changed"] == 0

    # ------------------------------------------------------------------ langkah 6: deviasi item per cluster
    dev_sum = np.zeros((k, len(items)))
    dev_cnt = np.zeros((k, len(items)))
    for c in range(k):
        m = final == c
        dev_sum[c] = C[m].sum(axis=0)
        dev_cnt[c] = rated_mask[m].sum(axis=0)
    dev = dev_sum / (dev_cnt + shrinkage)

    # ------------------------------------------------------------------ langkah 7: prediksi & evaluasi
    global_mean = float(np.nanmean(R))
    rows = []
    for ui, j, uid, actual in test:
        c = int(final[ui])
        pred = float(np.clip(user_mean[ui] + dev[c, j], 0.5, 5.0))
        rows.append({
            "user_id": uid, "item_index": j, "actual": actual,
            "user_mean": round(float(user_mean[ui]), 4), "cluster": c, "deviation": round(float(dev[c, j]), 4),
            "pred_clustercf": round(pred, 4), "pred_user_mean": round(float(user_mean[ui]), 4),
            "pred_global": round(global_mean, 4),
        })

    def scores(key: str) -> dict[str, float]:
        err = np.array([r[key] - r["actual"] for r in rows])
        return {"RMSE": round(float(np.sqrt((err ** 2).mean())), 4), "MAE": round(float(np.abs(err).mean()), 4)}

    films = []
    for iid in items:
        m = catalog.get(int(iid))
        films.append({"item_id": int(iid), "title": (m.title if m and m.title else f"Film #{iid}"),
                      "year": m.release_year if m else None})

    return {
        "sources": {
            "ratings": "backend/data/processed/ratings_clean.csv",
            "ratings_raw": "datasets/ratings_small.csv",
            "ratings_columns": {"user": "userId", "film": "movieId", "rating": "rating"},
            "titles": "backend/data/processed/links_clean.csv (movieId → tmdbId) + movies_metadata_clean.csv (title)",
            "code": "backend/app/services/kmeans_walkthrough.py",
            "model_code": "backend/app/recommender/model.py",
        },
        "params": {"n_users": len(users), "n_items": len(items), "k": k, "shrinkage": shrinkage, "seed": seed,
                   "max_iter": max_iter, "converged": converged, "n_iterations": len(iterations)},
        "films": films,
        "users": [int(u) for u in users],
        "ratings": _r(R, 1),
        "test": [{"user_id": uid, "item_index": j, "rating": actual} for _, j, uid, actual in test],
        "user_mean": _r(user_mean),
        "counts": counts.tolist(),
        "centered": _r(C),
        "norms": _r(norms),
        "normalized": _r(N),
        "init_rows": init,
        "iterations": iterations,
        "final_assign": final.tolist(),
        "dev_sum": _r(dev_sum),
        "dev_count": dev_cnt.astype(int).tolist(),
        "deviation": _r(dev),
        "global_mean": round(global_mean, 4),
        "predictions": rows,
        "metrics": {"ClusterCF": scores("pred_clustercf"), "User Mean": scores("pred_user_mean"),
                    "Global Mean": scores("pred_global")},
    }
