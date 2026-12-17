"""Perhitungan langkah demi langkah di dashboard: harus konsisten dengan rumus ClusterCF."""

import numpy as np
import pandas as pd

from app.services.catalog import Catalog
from app.services.kmeans_walkthrough import build_walkthrough


def ratings() -> pd.DataFrame:
    rng = np.random.default_rng(1)
    rows = []
    for u in range(1, 21):
        like_action = u <= 10
        for i in range(1, 9):
            base = 4.5 if (i <= 4) == like_action else 2.0
            rows.append((u, i, float(np.clip(base + rng.choice([-0.5, 0, 0.5]), 0.5, 5))))
    return pd.DataFrame(rows, columns=["user_id", "item_id", "rating"])


def test_walkthrough_is_consistent() -> None:
    w = build_walkthrough(ratings(), Catalog({}), n_users=20, n_items=8, k=2, max_iter=20)
    R = np.array([[np.nan if v is None else v for v in row] for row in w["ratings"]])
    # satu rating per user disembunyikan untuk data uji
    assert all(np.isnan(R[i, t["item_index"]]) for i, t in enumerate(w["test"]))
    # centering: rata-rata baris yang dirating = 0
    C = np.array(w["centered"])
    mask = ~np.isnan(R)
    assert np.allclose([C[i][mask[i]].sum() for i in range(len(R))], 0, atol=1e-3)
    # assign = jarak terkecil di setiap iterasi; inertia tidak pernah naik
    for it in w["iterations"]:
        assert it["assign"] == np.argmin(np.array(it["distances"]), axis=1).tolist()
    inert = [it["inertia"] for it in w["iterations"]]
    assert all(b <= a + 1e-9 for a, b in zip(inert, inert[1:]))
    assert w["params"]["converged"] is True
    # dua kelompok selera yang jelas terpisah
    assert sorted(np.bincount(w["final_assign"]).tolist()) == [10, 10]
    # prediksi = clip(rata-rata user + deviasi cluster)
    for p in w["predictions"]:
        assert abs(p["pred_clustercf"] - min(5, max(0.5, p["user_mean"] + p["deviation"]))) < 1e-3
    assert w["metrics"]["ClusterCF"]["RMSE"] < w["metrics"]["Global Mean"]["RMSE"]
