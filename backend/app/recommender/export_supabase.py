"""Ubah CSV Kaggle ke format kolom tabel Supabase (lihat supabase/schema.sql).

    python -m app.recommender.export_supabase
Hasil: backend/data/processed/movies.csv dan ratings.csv, siap diimpor lewat Table Editor.
"""

from __future__ import annotations

import pandas as pd

from app.recommender.data import BACKEND_DIR, DEFAULT_LINKS, DEFAULT_RATINGS, load_ratings

OUT_DIR = BACKEND_DIR / "data" / "processed"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ratings = load_ratings(DEFAULT_RATINGS)

    links = pd.read_csv(DEFAULT_LINKS) if DEFAULT_LINKS.exists() else pd.DataFrame(columns=["movieId"])
    movies = pd.DataFrame({"movie_id": sorted(ratings["item_id"].unique())})
    if len(links):
        links = links.rename(columns={"movieId": "movie_id", "imdbId": "imdb_id", "tmdbId": "tmdb_id"})
        links["imdb_id"] = links["imdb_id"].map(lambda x: f"tt{int(x):07d}" if pd.notna(x) else None)
        movies = movies.merge(links[["movie_id", "imdb_id", "tmdb_id"]], on="movie_id", how="left")
        movies["tmdb_id"] = movies["tmdb_id"].astype("Int64")
    movies.to_csv(OUT_DIR / "movies.csv", index=False)

    out = ratings.rename(columns={"item_id": "movie_id", "timestamp": "rated_at"})
    cols = [c for c in ["user_id", "movie_id", "rating", "rated_at"] if c in out.columns]
    out[cols].to_csv(OUT_DIR / "ratings.csv", index=False)
    print(f"movies.csv: {len(movies)} baris, ratings.csv: {len(out)} baris -> {OUT_DIR}")


if __name__ == "__main__":
    main()
