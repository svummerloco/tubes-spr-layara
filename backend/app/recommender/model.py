"""Model-based collaborative filtering berbasis clustering (KMeans), bukan matrix factorization.

Ide: user dikelompokkan berdasarkan pola rating (yang sudah di-centering). Untuk setiap cluster
dihitung seberapa jauh rating tiap item di atas/di bawah rata-rata anggotanya. Prediksi untuk
user u dan item i = rata-rata u + deviasi item i di cluster u.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from scipy import sparse
from sklearn.cluster import KMeans
from sklearn.preprocessing import normalize


@dataclass
class ClusterCF:
    n_clusters: int = 20
    shrinkage: float = 5.0
    random_state: int = 42

    # Diisi saat fit()
    kmeans: KMeans | None = field(default=None, repr=False)
    item_ids: np.ndarray = field(default_factory=lambda: np.empty(0, dtype=np.int64), repr=False)
    user_ids: np.ndarray = field(default_factory=lambda: np.empty(0, dtype=np.int64), repr=False)
    user_means: np.ndarray = field(default_factory=lambda: np.empty(0), repr=False)
    user_clusters: np.ndarray = field(default_factory=lambda: np.empty(0, dtype=np.int64), repr=False)
    cluster_item_dev: np.ndarray = field(default_factory=lambda: np.empty((0, 0)), repr=False)
    global_mean: float = 0.0
    popular_item_ids: np.ndarray = field(default_factory=lambda: np.empty(0, dtype=np.int64), repr=False)
    popular_scores: np.ndarray = field(default_factory=lambda: np.empty(0), repr=False)
    # Item yang sudah dirating tiap user (indeks kolom), agar tidak direkomendasikan ulang
    seen: sparse.csr_matrix | None = field(default=None, repr=False)
    # Pemetaan item_id (movieId Kaggle) -> tmdb_id, diisi oleh train.py
    tmdb_map: dict[int, int] = field(default_factory=dict, repr=False)

    _item_index: dict[int, int] = field(default_factory=dict, repr=False)
    _user_index: dict[int, int] = field(default_factory=dict, repr=False)

    # ------------------------------------------------------------------ training
    def fit(self, ratings: pd.DataFrame) -> "ClusterCF":
        """ratings: kolom `user_id`, `item_id`, `rating`."""
        df = ratings[["user_id", "item_id", "rating"]].dropna()
        self.user_ids, u_idx = np.unique(df["user_id"].to_numpy(), return_inverse=True)
        self.item_ids, i_idx = np.unique(df["item_id"].to_numpy(), return_inverse=True)
        self._rebuild_indexes()

        r = df["rating"].to_numpy(dtype=np.float64)
        n_users, n_items = len(self.user_ids), len(self.item_ids)
        self.global_mean = float(r.mean())

        counts = np.bincount(u_idx, minlength=n_users)
        self.user_means = np.bincount(u_idx, weights=r, minlength=n_users) / np.maximum(counts, 1)

        centered = r - self.user_means[u_idx]
        R = sparse.csr_matrix((centered, (u_idx, i_idx)), shape=(n_users, n_items))

        n_clusters = min(self.n_clusters, n_users)
        self.kmeans = KMeans(n_clusters=n_clusters, n_init=10, random_state=self.random_state)
        self.user_clusters = self.kmeans.fit_predict(normalize(R))

        # Deviasi item per cluster dengan shrinkage: sum(dev) / (count + λ)
        rated = sparse.csr_matrix((np.ones_like(centered), (u_idx, i_idx)), shape=(n_users, n_items))
        self.seen = rated
        membership = sparse.csr_matrix(
            (np.ones(n_users), (self.user_clusters, np.arange(n_users))), shape=(n_clusters, n_users)
        )
        dev_sum = np.asarray((membership @ R).todense())
        dev_cnt = np.asarray((membership @ rated).todense())
        self.cluster_item_dev = dev_sum / (dev_cnt + self.shrinkage)

        # Fallback populer: rata-rata berbobot (Bayesian average)
        item_cnt = np.bincount(i_idx, minlength=n_items)
        item_sum = np.bincount(i_idx, weights=r, minlength=n_items)
        m = float(np.percentile(item_cnt, 90))
        bayes = (item_sum + m * self.global_mean) / (item_cnt + m)
        order = np.argsort(-bayes)
        self.popular_item_ids = self.item_ids[order]
        self.popular_scores = bayes[order]
        return self

    # --------------------------------------------------------------- inference
    def predict(self, user_id: int, item_id: int) -> float:
        """Prediksi rating untuk user yang ada di data latih (dipakai untuk evaluasi)."""
        u = self._user_index.get(user_id)
        if u is None:
            return self.global_mean
        i = self._item_index.get(item_id)
        if i is None:
            return float(self.user_means[u])
        return float(np.clip(self.user_means[u] + self.cluster_item_dev[self.user_clusters[u], i], 0.5, 5.0))

    def has_user(self, user_id: int) -> bool:
        return user_id in self._user_index

    def predict_matrix(self) -> np.ndarray:
        """Skor prediksi semua user × semua item (dipakai evaluasi ranking)."""
        return np.clip(self.user_means[:, None] + self.cluster_item_dev[self.user_clusters], 0.5, 5.0)

    def recommend_for_user(self, user_id: int, n: int = 10) -> tuple[int, list[tuple[int, float]]]:
        """Top-n untuk active user yang ada di dataset. Item yang sudah dirating dikecualikan."""
        u = self._user_index.get(user_id)
        if u is None or self.seen is None:
            raise KeyError(user_id)
        cluster = int(self.user_clusters[u])
        scores = np.clip(self.user_means[u] + self.cluster_item_dev[cluster], 0.5, 5.0)
        scores[self.seen[u].indices] = -np.inf
        return cluster, self._top_n(scores, n)

    def _top_n(self, scores: np.ndarray, n: int) -> list[tuple[int, float]]:
        n = min(n, len(scores))
        top = np.argpartition(-scores, n - 1)[:n]
        top = top[np.argsort(-scores[top])]
        return [(int(self.item_ids[t]), float(scores[t])) for t in top if np.isfinite(scores[t])]

    def assign_cluster(self, user_ratings: dict[int, float]) -> tuple[int, float]:
        """Fold-in user baru: proyeksikan vektor ratingnya ke cluster terdekat."""
        if self.kmeans is None:
            raise RuntimeError("Model belum dilatih")
        known = {i: r for i, r in user_ratings.items() if i in self._item_index}
        values = np.fromiter(user_ratings.values(), dtype=np.float64)
        mean = float(values.mean()) if len(values) else self.global_mean

        vec = sparse.csr_matrix((1, len(self.item_ids)))
        if known:
            cols = np.array([self._item_index[i] for i in known])
            data = np.array(list(known.values()), dtype=np.float64) - mean
            vec = sparse.csr_matrix((data, (np.zeros_like(cols), cols)), shape=(1, len(self.item_ids)))
        cluster = int(self.kmeans.predict(normalize(vec))[0])
        return cluster, mean

    def recommend(self, user_ratings: dict[int, float], n: int = 20) -> tuple[int, list[tuple[int, float]]]:
        """Rekomendasi top-n item_id untuk user (baru atau lama) berdasarkan ratingnya."""
        cluster, mean = self.assign_cluster(user_ratings)
        scores = np.clip(mean + self.cluster_item_dev[cluster], 0.5, 5.0)
        seen = [self._item_index[i] for i in user_ratings if i in self._item_index]
        scores[seen] = -np.inf
        return cluster, self._top_n(scores, n)

    def popular(self, n: int = 20, exclude: set[int] | None = None) -> list[tuple[int, float]]:
        exclude = exclude or set()
        out: list[tuple[int, float]] = []
        for item_id, score in zip(self.popular_item_ids, self.popular_scores):
            if int(item_id) not in exclude:
                out.append((int(item_id), float(score)))
                if len(out) >= n:
                    break
        return out

    # ------------------------------------------------------------ persistence
    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self, path)

    @staticmethod
    def load(path: Path) -> "ClusterCF":
        model = joblib.load(path)
        if not isinstance(model, ClusterCF):
            raise TypeError(f"{path} bukan model ClusterCF")
        model._rebuild_indexes()
        return model

    def _rebuild_indexes(self) -> None:
        self._item_index = {int(v): k for k, v in enumerate(self.item_ids)}
        self._user_index = {int(v): k for k, v in enumerate(self.user_ids)}
