"""Skor rekomendasi per user yang ikut memperhitungkan aktivitas di aplikasi.

- Rating bintang yang diberikan di aplikasi menimpa rating dataset untuk film yang sama.
- Film yang ditonton tanpa rating dianggap sinyal suka yang ringan: rating implisit = rata-rata user + 0,5.
- Film yang sudah ditonton atau dirating tidak direkomendasikan lagi.
User tanpa aktivitas mendapat skor yang sama persis dengan model (recommend_for_user).
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from app.recommender.model import ClusterCF

IMPLICIT_BONUS = 0.5


def dataset_ratings(df: pd.DataFrame | None, user_id: int) -> dict[int, float]:
    if df is None:
        return {}
    rows = df[df["user_id"] == user_id]
    return {int(i): float(r) for i, r in zip(rows["item_id"], rows["rating"])}


def user_scores(
    model: ClusterCF,
    user_id: int,
    base: dict[int, float],
    app_ratings: dict[int, float],
    watched: set[int],
) -> np.ndarray:
    """Prediksi rating untuk semua item di model.item_ids. Item yang sudah dilihat/dirating = -inf."""
    index = model._item_index
    if not app_ratings and not watched:
        u = model._user_index[user_id]
        scores = np.clip(model.user_means[u] + model.cluster_item_dev[model.user_clusters[u]], 0.5, 5.0)
        if model.seen is not None:
            scores[model.seen[u].indices] = -np.inf
        return scores

    ratings = {**base, **app_ratings}
    mean = float(np.mean(list(ratings.values()))) if ratings else model.global_mean
    implicit = min(5.0, mean + IMPLICIT_BONUS)
    for m in watched:
        ratings.setdefault(m, implicit)
    cluster, user_mean = model.assign_cluster(ratings)
    scores = np.clip(user_mean + model.cluster_item_dev[cluster], 0.5, 5.0)
    seen = [index[m] for m in ratings if m in index]
    scores[seen] = -np.inf
    return scores


def top_items(model: ClusterCF, scores: np.ndarray, n: int, allowed: set[int] | None = None) -> list[tuple[int, float]]:
    """Top-n (item_id, skor), opsional dibatasi ke `allowed`."""
    if allowed is not None:
        mask = np.full(len(scores), -np.inf)
        idx = [model._item_index[i] for i in allowed if i in model._item_index]
        mask[idx] = scores[idx]
        scores = mask
    return model._top_n(scores, n)
