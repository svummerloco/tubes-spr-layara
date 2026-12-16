"""Tes kecil dengan data sintetis (tidak butuh dataset Kaggle)."""

import numpy as np
import pandas as pd

from app.recommender.evaluate import cross_validate, summarize
from app.recommender.model import ClusterCF


def synthetic_ratings(seed: int = 0) -> pd.DataFrame:
    """Dua kelompok selera: user 1–20 suka item 1–10, user 21–40 suka item 11–20."""
    rng = np.random.default_rng(seed)
    rows = []
    for u in range(1, 41):
        likes = range(1, 11) if u <= 20 else range(11, 21)
        for i in range(1, 21):
            if rng.random() < 0.6:
                base = 4.5 if i in likes else 1.5
                rows.append((u, i, float(np.clip(base + rng.normal(0, 0.4), 0.5, 5.0))))
    return pd.DataFrame(rows, columns=["user_id", "item_id", "rating"])


def test_clusters_separate_tastes() -> None:
    model = ClusterCF(n_clusters=2).fit(synthetic_ratings())
    first = {model.user_clusters[model._user_index[u]] for u in range(1, 21)}
    second = {model.user_clusters[model._user_index[u]] for u in range(21, 41)}
    assert len(first) == 1 and len(second) == 1 and first != second


def test_recommend_excludes_seen_and_prefers_liked_group() -> None:
    df = synthetic_ratings()
    model = ClusterCF(n_clusters=2).fit(df)
    _, recs = model.recommend_for_user(1, n=3)
    seen = set(df.loc[df["user_id"] == 1, "item_id"])
    assert recs and all(i not in seen for i, _ in recs)
    assert all(i <= 10 for i, _ in recs[:1])


def test_fold_in_new_user() -> None:
    model = ClusterCF(n_clusters=2).fit(synthetic_ratings())
    _, recs = model.recommend({11: 5.0, 12: 4.5, 1: 1.0}, n=3)
    assert all(i > 10 for i, _ in recs)


def test_cross_validation_reports_all_metrics() -> None:
    folds = cross_validate(synthetic_ratings(), n_clusters=2, n_splits=3, k=5)
    summary = summarize(folds)
    assert {"RMSE", "MAE", "Precision@5", "Recall@5", "NDCG@5"} <= set(summary.columns)
    ours = folds[folds["model"] == "ClusterCF (KMeans)"]
    glob = folds[folds["model"] == "Baseline: Global Mean"]
    assert ours["RMSE"].mean() < glob["RMSE"].mean()
