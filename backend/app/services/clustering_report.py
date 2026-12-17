"""Laporan clustering untuk halaman dashboard tugas.

Semua angka berasal dari output model yang asli:
- reports/*.json|csv yang ditulis `python -m app.recommender.train` (cross validation, tuning, statistik dataset);
- model ClusterCF yang dimuat API (anggota tiap cluster, deviasi item per cluster, inertia KMeans);
- data rating yang sama dengan yang dipakai training (profil genre tiap cluster, proyeksi 2D user).
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy import sparse
from sklearn.decomposition import TruncatedSVD
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import normalize

from app.recommender.model import ClusterCF
from app.services.catalog import Catalog

METRIC_KEYS = ("RMSE", "MAE", "Precision@10", "Recall@10", "NDCG@10")
_PM = re.compile(r"^\s*(-?\d+(?:\.\d+)?)\s*±\s*(-?\d+(?:\.\d+)?)\s*$")


def parse_pm(value: Any) -> dict[str, float] | None:
    """'0.9132 ± 0.0052' -> {'mean': 0.9132, 'std': 0.0052}; '-' atau kosong -> None."""
    if not isinstance(value, str):
        return None
    m = _PM.match(value)
    return {"mean": float(m.group(1)), "std": float(m.group(2))} if m else None


def _read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else None


def _read_csv(path: Path) -> list[dict[str, Any]]:
    if not path.exists():
        return []
    df = pd.read_csv(path)
    return [{k: (None if pd.isna(v) else v) for k, v in row.items()} for row in df.to_dict(orient="records")]


def _user_matrix(model: ClusterCF, ratings: pd.DataFrame) -> sparse.csr_matrix:
    """Matriks rating user × item yang sudah di-centering, sama seperti input KMeans saat training."""
    u = ratings["user_id"].map(model._user_index)
    i = ratings["item_id"].map(model._item_index)
    ok = u.notna() & i.notna()
    u, i = u[ok].astype(int).to_numpy(), i[ok].astype(int).to_numpy()
    r = ratings.loc[ok, "rating"].to_numpy(dtype=np.float64)
    centered = r - model.user_means[u]
    return sparse.csr_matrix((centered, (u, i)), shape=(len(model.user_ids), len(model.item_ids)))


def _genre_profile(
    model: ClusterCF, catalog: Catalog, ratings: pd.DataFrame, top: int = 3
) -> dict[int, list[dict[str, Any]]]:
    """Genre yang paling khas tiap cluster: porsi rating ≥ 4 di genre itu dibanding porsi seluruh user (lift)."""
    liked = ratings[ratings["rating"] >= 4.0][["user_id", "item_id"]].copy()
    liked["cluster"] = liked["user_id"].map(
        {int(uid): int(c) for uid, c in zip(model.user_ids, model.user_clusters)}
    )
    liked = liked.dropna(subset=["cluster"])
    rows = [
        (int(c), g)
        for c, iid in zip(liked["cluster"], liked["item_id"])
        for g in ((catalog.get(int(iid)).genres if catalog.get(int(iid)) else []) or [])
    ]
    if not rows:
        return {}
    gdf = pd.DataFrame(rows, columns=["cluster", "genre"])
    overall = gdf["genre"].value_counts(normalize=True)
    out: dict[int, list[dict[str, Any]]] = {}
    for c, part in gdf.groupby("cluster"):
        share = part["genre"].value_counts(normalize=True)
        share = share[share >= 0.03]  # genre yang sangat jarang tidak dianggap ciri cluster
        lift = (share / overall.reindex(share.index)).sort_values(ascending=False).head(top)
        out[int(c)] = [
            {"genre": g, "share": round(float(share[g]), 4), "lift": round(float(v), 3)} for g, v in lift.items()
        ]
    return out


def _top_films(model: ClusterCF, catalog: Catalog, c: int, members: np.ndarray, n: int = 5) -> list[dict[str, Any]]:
    """Film dengan deviasi rating tertinggi di cluster (yang dinilai cukup banyak anggota)."""
    if model.seen is None or len(members) == 0:
        return []
    counts = np.asarray(model.seen[members].sum(axis=0)).ravel()
    dev = model.cluster_item_dev[c].copy()
    min_raters = max(5, int(0.1 * len(members)))
    dev[counts < min_raters] = -np.inf
    order = np.argsort(-dev)[:n]
    films = []
    for j in order:
        if not np.isfinite(dev[j]):
            break
        iid = int(model.item_ids[j])
        m = catalog.get(iid)
        films.append({
            "item_id": iid,
            "title": (m.title if m and m.title else f"Film #{iid}"),
            "year": m.release_year if m else None,
            "deviation": round(float(dev[j]), 3),
            "raters": int(counts[j]),
        })
    return films


def build_clustering_report(
    model: ClusterCF | None, catalog: Catalog, ratings: pd.DataFrame | None, reports_dir: Path
) -> dict[str, Any]:
    metrics = _read_json(reports_dir / "metrics.json") or {}
    summary = [
        {"model": row.get("model"), **{k: parse_pm(row.get(k)) for k in METRIC_KEYS}}
        for row in metrics.get("ringkasan", [])
    ]
    report: dict[str, Any] = {
        "config": {k: metrics.get(k) for k in ("n_clusters", "folds", "k", "threshold_relevan")},
        "dataset": _read_json(reports_dir / "dataset_stats.json"),
        "summary": summary,
        "per_fold": _read_csv(reports_dir / "cv_per_fold.csv"),
        "tuning": _read_csv(reports_dir / "tuning_n_clusters.csv"),
        "model_loaded": model is not None,
        "inertia": None,
        "silhouette": None,
        "clusters": [],
        "projection": None,
    }

    if model is None or model.kmeans is None:
        # Tanpa model: ukuran cluster tetap bisa ditampilkan dari laporan training.
        report["clusters"] = [
            {"id": int(r["cluster"]), "n_users": int(r["jumlah_user"])}
            for r in _read_csv(reports_dir / "cluster_sizes.csv")
        ]
        return report

    report["config"]["n_clusters"] = int(model.kmeans.n_clusters)
    report["inertia"] = round(float(model.kmeans.inertia_), 4)
    labels = model.user_clusters
    n_users = len(labels)
    sizes = np.bincount(labels, minlength=model.kmeans.n_clusters)
    n_ratings = np.asarray(model.seen.sum(axis=1)).ravel() if model.seen is not None else np.zeros(n_users)

    genres: dict[int, list[dict[str, Any]]] = {}
    if ratings is not None and len(ratings):
        X = normalize(_user_matrix(model, ratings))
        if 1 < model.kmeans.n_clusters < n_users:
            report["silhouette"] = round(float(silhouette_score(X, labels, metric="cosine")), 4)
        svd = TruncatedSVD(n_components=2, random_state=42)
        xy = svd.fit_transform(X)
        report["projection"] = {
            "explained_variance": [round(float(v), 4) for v in svd.explained_variance_ratio_],
            "points": [
                [round(float(x), 4), round(float(y), 4), int(c), int(uid)]
                for (x, y), c, uid in zip(xy, labels, model.user_ids)
            ],
        }
        genres = _genre_profile(model, catalog, ratings)

    for c in range(model.kmeans.n_clusters):
        members = np.flatnonzero(labels == c)
        report["clusters"].append({
            "id": c,
            "n_users": int(sizes[c]),
            "share": round(float(sizes[c] / n_users), 4) if n_users else 0.0,
            "avg_user_mean": round(float(model.user_means[members].mean()), 3) if len(members) else None,
            "median_ratings_per_user": float(np.median(n_ratings[members])) if len(members) else None,
            "total_ratings": int(n_ratings[members].sum()) if len(members) else 0,
            "top_genres": genres.get(c, []),
            "top_films": _top_films(model, catalog, c, members),
        })
    return report
