"""Daftar film untuk landing page (sebelum user memasukkan ID): dihitung sekali dari ratings CSV."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd


@dataclass(frozen=True)
class ShowcaseItem:
    item_id: int
    n_ratings: int
    avg_rating: float


@dataclass(frozen=True)
class Showcase:
    most_watched: list[ShowcaseItem]
    top_rated: list[ShowcaseItem]
    n_ratings: int
    n_users: int
    n_movies: int


def compute_showcase(df: pd.DataFrame, n: int = 12) -> Showcase:
    """most_watched: jumlah rating terbanyak. top_rated: rata-rata Bayesian (sama dengan fallback populer
    di model), jadi film dengan satu-dua rating bintang 5 tidak langsung naik ke atas."""
    g = df.groupby("item_id")["rating"].agg(["count", "mean", "sum"])
    m = float(np.percentile(g["count"], 90))
    c = float(df["rating"].mean())
    g["bayes"] = (g["sum"] + m * c) / (g["count"] + m)

    def items(frame: pd.DataFrame) -> list[ShowcaseItem]:
        return [
            ShowcaseItem(item_id=int(i), n_ratings=int(r["count"]), avg_rating=round(float(r["mean"]), 2))
            for i, r in frame.head(n).iterrows()
        ]

    return Showcase(
        most_watched=items(g.sort_values(["count", "mean"], ascending=[False, False], kind="stable")),
        top_rated=items(g.sort_values("bayes", ascending=False, kind="stable")),
        n_ratings=int(len(df)),
        n_users=int(df["user_id"].nunique()),
        n_movies=int(g.shape[0]),
    )
