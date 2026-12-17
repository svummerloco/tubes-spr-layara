"""Katalog film lokal: judul, tahun, genre, durasi, dan sinopsis dari metadata Kaggle, plus statistik rating.

Dipakai untuk baris per genre dan sebagai cadangan kalau TMDB tidak menjawab. Poster tetap dari TMDB
(path poster di metadata Kaggle sudah banyak yang tidak berlaku).
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import pandas as pd

from app.recommender.data import DEFAULT_LINKS, PROCESSED_DIR

METADATA = PROCESSED_DIR / "movies_metadata_clean.csv"

# Genre TMDB (Inggris) -> label Indonesia untuk judul baris.
GENRE_ID = {
    "Action": "Aksi",
    "Adventure": "Petualangan",
    "Animation": "Animasi",
    "Comedy": "Komedi",
    "Crime": "Kriminal",
    "Documentary": "Dokumenter",
    "Drama": "Drama",
    "Family": "Keluarga",
    "Fantasy": "Fantasi",
    "History": "Sejarah",
    "Horror": "Horor",
    "Music": "Musik",
    "Mystery": "Misteri",
    "Romance": "Romansa",
    "Science Fiction": "Fiksi ilmiah",
    "Thriller": "Thriller",
    "War": "Perang",
    "Western": "Western",
    "TV Movie": "Film TV",
    "Foreign": "Film asing",
}


@dataclass
class CatalogMovie:
    item_id: int
    tmdb_id: int | None
    title: str | None = None
    release_year: str | None = None
    genres: list[str] = field(default_factory=list)  # label Indonesia
    runtime: int | None = None
    overview: str | None = None
    n_ratings: int = 0
    avg_rating: float | None = None
    bayes: float = 0.0


class Catalog:
    def __init__(self, movies: dict[int, CatalogMovie]) -> None:
        self.movies = movies
        self.by_genre: dict[str, list[int]] = {}
        for m in movies.values():
            for g in m.genres:
                self.by_genre.setdefault(g, []).append(m.item_id)
        # Urutan tetap (data tidak berubah selama server jalan): dihitung sekali, bukan tiap request.
        ms = list(movies.values())
        self.by_count = [m.item_id for m in sorted(ms, key=lambda m: (m.n_ratings, m.avg_rating or 0), reverse=True)]
        self.by_bayes = [m.item_id for m in sorted(ms, key=lambda m: m.bayes, reverse=True)]

    def get(self, item_id: int) -> CatalogMovie | None:
        return self.movies.get(item_id)

    def __contains__(self, item_id: int) -> bool:
        return item_id in self.movies

    @classmethod
    def build(cls, ratings: pd.DataFrame | None, links: Path = DEFAULT_LINKS, metadata: Path = METADATA) -> "Catalog":
        movies: dict[int, CatalogMovie] = {}
        if links.exists():
            lk = pd.read_csv(links, usecols=["movieId", "tmdbId"])
            for mid, tid in zip(lk["movieId"], lk["tmdbId"]):
                movies[int(mid)] = CatalogMovie(item_id=int(mid), tmdb_id=None if pd.isna(tid) else int(tid))
        if metadata.exists() and movies:
            md = pd.read_csv(
                metadata,
                usecols=["tmdb_id", "title", "release_year", "genres", "runtime", "overview"],
                dtype={"tmdb_id": "Int64"},
            ).drop_duplicates("tmdb_id")
            by_tmdb = {int(r.tmdb_id): r for r in md.itertuples(index=False) if not pd.isna(r.tmdb_id)}
            for m in movies.values():
                r = by_tmdb.get(m.tmdb_id) if m.tmdb_id is not None else None
                if r is None:
                    continue
                m.title = r.title if isinstance(r.title, str) else None
                m.release_year = str(int(r.release_year)) if not pd.isna(r.release_year) else None
                m.genres = [GENRE_ID.get(g.strip(), g.strip()) for g in str(r.genres).split("|")] if isinstance(r.genres, str) else []
                m.runtime = int(r.runtime) if not pd.isna(r.runtime) and r.runtime > 0 else None
                m.overview = r.overview if isinstance(r.overview, str) else None
        if ratings is not None and len(ratings):
            g = ratings.groupby("item_id")["rating"].agg(["count", "mean", "sum"])
            prior_n = float(np.percentile(g["count"], 90))
            prior = float(ratings["rating"].mean())
            g["bayes"] = (g["sum"] + prior_n * prior) / (g["count"] + prior_n)
            for iid, row in g.iterrows():
                m = movies.setdefault(int(iid), CatalogMovie(item_id=int(iid), tmdb_id=None))
                m.n_ratings = int(row["count"])
                m.avg_rating = round(float(row["mean"]), 2)
                m.bayes = float(row["bayes"])
        return cls(movies)
