"""Laporan dashboard clustering: angka dibaca dari output training dan model, bukan dikarang."""

import json
from pathlib import Path

import numpy as np
import pandas as pd

from app.recommender.model import ClusterCF
from app.services.catalog import Catalog, CatalogMovie
from app.services.clustering_report import build_clustering_report, parse_pm


def test_parse_pm() -> None:
    assert parse_pm("0.9132 ± 0.0052") == {"mean": 0.9132, "std": 0.0052}
    assert parse_pm("-") is None
    assert parse_pm(None) is None


def write_reports(d: Path) -> None:
    (d / "metrics.json").write_text(json.dumps({
        "n_clusters": 2, "folds": 3, "k": 10, "threshold_relevan": 4.0,
        "ringkasan": [{"model": "ClusterCF (KMeans)", "RMSE": "0.9 ± 0.01", "MAE": "0.7 ± 0.02",
                       "Precision@10": "-", "Recall@10": "-", "NDCG@10": "-"}],
    }), encoding="utf-8")
    pd.DataFrame({"cluster": [0, 1], "jumlah_user": [3, 2]}).to_csv(d / "cluster_sizes.csv", index=False)


def test_without_model_uses_training_report(tmp_path: Path) -> None:
    write_reports(tmp_path)
    r = build_clustering_report(None, Catalog({}), None, tmp_path)
    assert r["model_loaded"] is False
    assert [c["n_users"] for c in r["clusters"]] == [3, 2]
    assert r["summary"][0]["RMSE"] == {"mean": 0.9, "std": 0.01}
    assert r["summary"][0]["NDCG@10"] is None


def test_with_model_counts_members(tmp_path: Path) -> None:
    write_reports(tmp_path)
    rng = np.random.default_rng(0)
    rows = [(u, i, float(rng.choice([1.0, 2.0, 4.0, 5.0]))) for u in range(1, 13) for i in range(1, 16)]
    ratings = pd.DataFrame(rows, columns=["user_id", "item_id", "rating"])
    model = ClusterCF(n_clusters=3, random_state=0).fit(ratings)
    catalog = Catalog({i: CatalogMovie(item_id=i, tmdb_id=None, title=f"F{i}", genres=["Drama"]) for i in range(1, 16)})
    r = build_clustering_report(model, catalog, ratings, tmp_path)
    assert r["model_loaded"] is True
    assert r["config"]["n_clusters"] == 3
    assert sum(c["n_users"] for c in r["clusters"]) == 12
    assert len(r["projection"]["points"]) == 12
    assert r["silhouette"] is not None
