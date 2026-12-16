"""Evaluasi dengan K-Fold cross validation.

Metrik (dihitung per fold, lalu dirata-rata ± standar deviasi):
- RMSE, MAE       : akurasi prediksi rating pada data uji.
- Precision@K     : proporsi item top-K yang relevan (rating uji >= ambang).
- Recall@K        : proporsi item relevan di data uji yang muncul di top-K.
- NDCG@K          : kualitas urutan top-K (item relevan di posisi atas bernilai lebih tinggi).

Pembanding (baseline): Global Mean, User Mean, dan Popularitas (khusus metrik ranking).
"""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.model_selection import KFold

from app.recommender.model import ClusterCF

RATING_METRICS = ["RMSE", "MAE"]


def _ranking_metrics(
    scores: np.ndarray,
    model: ClusterCF,
    test: pd.DataFrame,
    k: int,
    threshold: float,
) -> dict[str, float]:
    """scores: matriks (user latih × item latih). Item yang sudah dirating di data latih di-mask."""
    assert model.seen is not None
    scores = scores.copy()
    seen = model.seen.tocoo()
    scores[seen.row, seen.col] = -np.inf

    k = min(k, scores.shape[1])
    top_k = np.argpartition(-scores, k - 1, axis=1)[:, :k]
    order = np.take_along_axis(scores, top_k, axis=1).argsort(axis=1)[:, ::-1]
    top_k = np.take_along_axis(top_k, order, axis=1)

    discounts = 1.0 / np.log2(np.arange(2, k + 2))
    precisions, recalls, ndcgs = [], [], []
    relevant = test[test["rating"] >= threshold]
    for user_id, group in relevant.groupby("user_id"):
        u = model._user_index.get(int(user_id))
        if u is None:
            continue  # user tidak ada di data latih fold ini
        rel_items = set(int(i) for i in group["item_id"])
        recs = [int(model.item_ids[i]) for i in top_k[u]]
        hits = np.array([r in rel_items for r in recs], dtype=float)
        precisions.append(hits.sum() / k)
        recalls.append(hits.sum() / len(rel_items))
        ideal = discounts[: min(len(rel_items), k)].sum()
        ndcgs.append(float((hits * discounts).sum() / ideal))
    return {
        f"Precision@{k}": float(np.mean(precisions)) if precisions else 0.0,
        f"Recall@{k}": float(np.mean(recalls)) if recalls else 0.0,
        f"NDCG@{k}": float(np.mean(ndcgs)) if ndcgs else 0.0,
    }


def evaluate_fold(
    train: pd.DataFrame,
    test: pd.DataFrame,
    n_clusters: int,
    k: int,
    threshold: float,
    seed: int,
) -> list[dict[str, float | str]]:
    model = ClusterCF(n_clusters=n_clusters, random_state=seed).fit(train)
    y_true = test["rating"].to_numpy()

    preds = {
        "ClusterCF (KMeans)": np.array(
            [model.predict(int(u), int(i)) for u, i in zip(test["user_id"], test["item_id"])]
        ),
        "Baseline: Global Mean": np.full(len(test), model.global_mean),
        "Baseline: User Mean": np.array(
            [
                model.user_means[model._user_index[int(u)]] if model.has_user(int(u)) else model.global_mean
                for u in test["user_id"]
            ]
        ),
    }

    # Skor ranking: model vs popularitas (sama untuk semua user)
    pop = np.zeros(len(model.item_ids))
    pop[[model._item_index[int(i)] for i in model.popular_item_ids]] = model.popular_scores
    ranking_scores = {
        "ClusterCF (KMeans)": model.predict_matrix(),
        "Baseline: Popularitas": np.tile(pop, (len(model.user_ids), 1)),
    }

    rows: list[dict[str, float | str]] = []
    for name in ["ClusterCF (KMeans)", "Baseline: Global Mean", "Baseline: User Mean", "Baseline: Popularitas"]:
        row: dict[str, float | str] = {"model": name}
        if name in preds:
            row["RMSE"] = float(np.sqrt(mean_squared_error(y_true, preds[name])))
            row["MAE"] = float(mean_absolute_error(y_true, preds[name]))
        if name in ranking_scores:
            row.update(_ranking_metrics(ranking_scores[name], model, test, k, threshold))
        rows.append(row)
    return rows


def cross_validate(
    ratings: pd.DataFrame,
    n_clusters: int = 20,
    n_splits: int = 5,
    k: int = 10,
    threshold: float = 4.0,
    seed: int = 42,
) -> pd.DataFrame:
    """Kembalikan hasil per fold (satu baris per fold × model)."""
    kf = KFold(n_splits=n_splits, shuffle=True, random_state=seed)
    rows = []
    for fold, (tr, te) in enumerate(kf.split(ratings), start=1):
        for row in evaluate_fold(ratings.iloc[tr], ratings.iloc[te], n_clusters, k, threshold, seed):
            rows.append({"fold": fold, "n_clusters": n_clusters, **row})
    return pd.DataFrame(rows)


def summarize(folds: pd.DataFrame) -> pd.DataFrame:
    """Rata-rata ± standar deviasi setiap metrik per model."""
    metric_cols = [c for c in folds.columns if c not in {"fold", "model", "n_clusters"}]
    out = []
    for name, g in folds.groupby("model", sort=False):
        row: dict[str, str] = {"model": str(name)}
        for c in metric_cols:
            vals = g[c].dropna()
            row[c] = f"{vals.mean():.4f} ± {vals.std(ddof=1):.4f}" if len(vals) else "-"
        out.append(row)
    return pd.DataFrame(out)
