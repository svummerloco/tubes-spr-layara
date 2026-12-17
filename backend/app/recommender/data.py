"""Memuat dan meringkas dataset Kaggle (The Movies Dataset / format MovieLens)."""

from __future__ import annotations

import os
from pathlib import Path

import numpy as np
import pandas as pd

BACKEND_DIR = Path(__file__).resolve().parents[2]
# Dataset mentah Kaggle: SPR/datasets/ (hanya dibaca, tidak pernah diubah, tidak di-commit).
DATASETS_DIR = BACKEND_DIR.parent / "datasets"
RAW_RATINGS = DATASETS_DIR / "ratings_small.csv"
RAW_LINKS = DATASETS_DIR / "links_small.csv"

# Hasil cleaning (app/recommender/clean.py): backend/data/processed/ (tidak di-commit).
PROCESSED_DIR = Path(os.getenv("LAYARA_DATA_DIR", "").strip() or BACKEND_DIR / "data") / "processed"
CLEAN_RATINGS = PROCESSED_DIR / "ratings_clean.csv"
CLEAN_LINKS = PROCESSED_DIR / "links_clean.csv"

# Training, API, dan ekspor Supabase memakai data bersih.
DEFAULT_RATINGS = CLEAN_RATINGS
DEFAULT_LINKS = CLEAN_LINKS


def load_ratings(path: Path = DEFAULT_RATINGS) -> pd.DataFrame:
    """Kembalikan DataFrame dengan kolom user_id, item_id, rating, timestamp."""
    if not path.exists():
        raise FileNotFoundError(
            f"Dataset tidak ditemukan: {path}. Jalankan dulu: python -m app.recommender.clean"
        )
    df = pd.read_csv(path)
    df = df.rename(columns={"userId": "user_id", "movieId": "item_id"})
    missing = {"user_id", "item_id", "rating"} - set(df.columns)
    if missing:
        raise ValueError(f"Kolom wajib tidak ada di {path.name}: {sorted(missing)}")
    df = df.dropna(subset=["user_id", "item_id", "rating"])
    df["user_id"] = df["user_id"].astype(np.int64)
    df["item_id"] = df["item_id"].astype(np.int64)
    df["rating"] = df["rating"].astype(np.float64)
    # Satu user–item satu rating (ambil yang terakhir kalau ada duplikat)
    if "timestamp" in df.columns:
        df = df.sort_values("timestamp")
    return df.drop_duplicates(["user_id", "item_id"], keep="last").reset_index(drop=True)


def load_tmdb_map(path: Path = DEFAULT_LINKS) -> dict[int, int]:
    """movieId -> tmdbId. File links tidak wajib; tanpa itu UI hanya menampilkan ID."""
    if not path.exists():
        return {}
    links = pd.read_csv(path).dropna(subset=["movieId", "tmdbId"])
    return {int(m): int(t) for m, t in zip(links["movieId"], links["tmdbId"])}


def describe(df: pd.DataFrame) -> dict[str, object]:
    """Statistik dataset untuk bagian 'Data' di laporan."""
    n_users = int(df["user_id"].nunique())
    n_items = int(df["item_id"].nunique())
    per_user = df.groupby("user_id").size()
    per_item = df.groupby("item_id").size()
    return {
        "jumlah_rating": int(len(df)),
        "jumlah_user": n_users,
        "jumlah_item": n_items,
        "sparsity_persen": round(100 * (1 - len(df) / (n_users * n_items)), 3),
        "rating_min": float(df["rating"].min()),
        "rating_max": float(df["rating"].max()),
        "rating_rata2": round(float(df["rating"].mean()), 4),
        "rating_per_user_min_median_max": [int(per_user.min()), float(per_user.median()), int(per_user.max())],
        "rating_per_item_min_median_max": [int(per_item.min()), float(per_item.median()), int(per_item.max())],
        "distribusi_rating": {str(k): int(v) for k, v in df["rating"].value_counts().sort_index().items()},
    }
