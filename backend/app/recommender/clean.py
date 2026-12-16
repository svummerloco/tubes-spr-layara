"""Tahap cleaning dataset mentah sebelum training.

    python -m app.recommender.clean

Input  (hanya dibaca, tidak diubah): SPR/datasets/ratings_small.csv, links_small.csv
Output (data bersih)               : backend/data/processed/ratings_clean.csv, links_clean.csv
Laporan                            : backend/reports/cleaning_*.{md,csv,json}

Setiap langkah mencatat jumlah baris sebelum, dibuang, dan sesudah. Baris yang dibuang disimpan
bersama alasannya di reports/cleaning_dropped_rows.csv agar bisa ditelusuri.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
import pandas as pd

from app.recommender.data import CLEAN_LINKS, CLEAN_RATINGS, RAW_LINKS, RAW_RATINGS
from app.recommender.report import REPORTS_DIR, StepLog, save_json, save_table

RATING_COLS = ["userId", "movieId", "rating", "timestamp"]
LINK_COLS = ["movieId", "imdbId", "tmdbId"]


class Cleaner:
    def __init__(self, log: StepLog) -> None:
        self.log = log
        self.steps: list[dict[str, object]] = []
        self.dropped: list[pd.DataFrame] = []

    def apply(
        self,
        df: pd.DataFrame,
        keep: pd.Series,
        file: str,
        title: str,
        description: str,
    ) -> pd.DataFrame:
        """Simpan baris dengan keep=True, catat sisanya sebagai baris dibuang."""
        before = len(df)
        removed = df[~keep]
        if len(removed):
            self.dropped.append(removed.assign(file=file, alasan=title))
        out = df[keep].copy()
        self.steps.append({
            "no": len(self.steps) + 1,
            "file": file,
            "langkah": title,
            "baris_sebelum": before,
            "dibuang": before - len(out),
            "baris_sesudah": len(out),
        })
        self.log.step(f"[{file}] {title}", description,
                      {"baris sebelum": before, "dibuang": before - len(out), "baris sesudah": len(out)})
        return out

    def note(self, file: str, title: str, description: str, details: dict[str, object]) -> None:
        """Langkah yang tidak membuang baris (mis. mengosongkan nilai tidak valid)."""
        n = int(details.get("baris", 0))
        self.steps.append({"no": len(self.steps) + 1, "file": file, "langkah": title,
                           "baris_sebelum": n, "dibuang": 0, "baris_sesudah": n})
        self.log.step(f"[{file}] {title}", description, details)


def _is_positive_int(s: pd.Series) -> pd.Series:
    return s.notna() & (s > 0) & (np.floor(s) == s)


def missing_table(df: pd.DataFrame, file: str) -> pd.DataFrame:
    stripped = df.apply(lambda c: c.str.strip())
    return pd.DataFrame({
        "file": file,
        "kolom": df.columns,
        "kosong": [int((stripped[c].isna() | (stripped[c] == "")).sum()) for c in df.columns],
    })


def clean_ratings(raw: pd.DataFrame, c: Cleaner) -> pd.DataFrame:
    f = "ratings"
    df = raw.copy()
    df["_row"] = np.arange(2, len(df) + 2)  # nomor baris di CSV asli (baris 1 = header)

    stripped = df[RATING_COLS].apply(lambda col: col.str.strip())
    df = c.apply(df, ~(stripped.isna() | (stripped == "")).any(axis=1), f,
                 "Buang baris dengan nilai kosong",
                 "Baris yang salah satu kolom `userId`, `movieId`, `rating`, atau `timestamp`-nya kosong dibuang.")

    num = df[RATING_COLS].apply(pd.to_numeric, errors="coerce")
    df = c.apply(df, num.notna().all(axis=1), f,
                 "Buang baris dengan nilai bukan angka",
                 "Semua kolom harus berupa angka. Nilai yang gagal dikonversi dianggap baris rusak.")
    df[RATING_COLS] = df[RATING_COLS].apply(pd.to_numeric)

    df = c.apply(df, _is_positive_int(df["userId"]) & _is_positive_int(df["movieId"]), f,
                 "Validasi userId dan movieId",
                 "`userId` dan `movieId` harus bilangan bulat positif.")

    r = df["rating"]
    df = c.apply(df, (r >= 0.5) & (r <= 5.0) & (np.floor(r * 2) == r * 2), f,
                 "Validasi rentang rating",
                 "Rating harus di antara 0.5 dan 5.0 dengan kelipatan 0.5 (skala dataset).")

    t = df["timestamp"]
    df = c.apply(df, (t >= 0) & (np.floor(t) == t), f,
                 "Validasi timestamp",
                 "`timestamp` harus bilangan bulat Unix yang tidak negatif.")

    df = c.apply(df, ~df.duplicated(subset=RATING_COLS, keep="first"), f,
                 "Buang duplikat persis",
                 "Baris yang isinya identik di semua kolom hanya disimpan satu.")

    df = df.sort_values(["userId", "movieId", "timestamp"])
    df = c.apply(df, ~df.duplicated(subset=["userId", "movieId"], keep="last"), f,
                 "Satu rating per pasangan user–film",
                 "Jika satu user merating film yang sama lebih dari sekali, yang dipakai rating dengan "
                 "timestamp terbaru.")
    return df.astype({"userId": "int64", "movieId": "int64", "timestamp": "int64"})


def clean_links(raw: pd.DataFrame, c: Cleaner) -> pd.DataFrame:
    f = "links"
    df = raw.copy()
    df["_row"] = np.arange(2, len(df) + 2)

    mid = pd.to_numeric(df["movieId"].str.strip(), errors="coerce")
    df = c.apply(df, _is_positive_int(mid), f,
                 "Validasi movieId",
                 "Baris dengan `movieId` kosong, bukan angka, atau bukan bilangan bulat positif dibuang.")
    df["movieId"] = pd.to_numeric(df["movieId"].str.strip()).astype("int64")

    df = c.apply(df, ~df.duplicated(subset=["movieId"], keep="first"), f,
                 "Buang movieId duplikat",
                 "Setiap `movieId` hanya boleh punya satu baris pemetaan; yang pertama disimpan.")

    tmdb = pd.to_numeric(df["tmdbId"].str.strip(), errors="coerce")
    bad_tmdb = ~_is_positive_int(tmdb)
    df["tmdbId"] = tmdb.where(~bad_tmdb).astype("Int64")
    dup_tmdb = df["tmdbId"].notna() & df.duplicated(subset=["tmdbId"], keep=False)
    c.note(f, "Periksa tmdbId",
           "`tmdbId` kosong/tidak valid dikosongkan (film tetap dipakai untuk training, hanya tanpa poster). "
           "tmdbId yang dipakai lebih dari satu movieId dicatat, tidak dibuang.",
           {"baris": len(df), "tmdbId kosong/tidak valid": int(bad_tmdb.sum()),
            "baris dengan tmdbId ganda": int(dup_tmdb.sum())})

    imdb = df["imdbId"].str.strip()
    df["imdbId"] = imdb.where(imdb.str.fullmatch(r"\d{1,8}", na=False))
    return df


def cross_check(ratings: pd.DataFrame, links: pd.DataFrame, c: Cleaner) -> tuple[pd.DataFrame, pd.DataFrame]:
    known = set(links["movieId"])
    ratings = c.apply(ratings, ratings["movieId"].isin(known), "ratings",
                      "Cocokkan movieId ratings dengan links",
                      "Rating untuk film yang tidak ada di `links` dibuang, karena film itu tidak bisa "
                      "dipetakan ke TMDB maupun divalidasi.")
    rated = set(ratings["movieId"])
    links = c.apply(links, links["movieId"].isin(rated), "links",
                    "Simpan hanya film yang punya rating",
                    "Film di `links` yang tidak pernah dirating tidak berguna untuk collaborative filtering.")
    return ratings, links


def main() -> None:
    p = argparse.ArgumentParser(description="Cleaning dataset Layara")
    p.add_argument("--ratings", type=Path, default=RAW_RATINGS)
    p.add_argument("--links", type=Path, default=RAW_LINKS)
    args = p.parse_args()

    for path in (args.ratings, args.links):
        if not path.exists():
            raise SystemExit(f"File mentah tidak ditemukan: {path}")

    log = StepLog("Log Cleaning Dataset Layara", filename="cleaning_log.md")
    c = Cleaner(log)

    raw_r = pd.read_csv(args.ratings, dtype=str, keep_default_na=False)
    raw_l = pd.read_csv(args.links, dtype=str, keep_default_na=False)
    for name, df, cols in (("ratings", raw_r, RATING_COLS), ("links", raw_l, LINK_COLS)):
        missing_cols = set(cols) - set(df.columns)
        if missing_cols:
            raise SystemExit(f"Kolom wajib tidak ada di {name}: {sorted(missing_cols)}")

    missing = pd.concat([missing_table(raw_r[RATING_COLS], "ratings"),
                         missing_table(raw_l[LINK_COLS], "links")], ignore_index=True)
    save_table("cleaning_missing_values", missing)
    log.step("Memuat data mentah",
             f"Membaca `{args.ratings.name}` dan `{args.links.name}` sebagai teks (agar nilai rusak "
             "terdeteksi). File asli tidak diubah.",
             {"baris ratings": len(raw_r), "baris links": len(raw_l),
              "duplikat persis ratings": int(raw_r.duplicated().sum()),
              "duplikat persis links": int(raw_l.duplicated().sum())})
    log.table(missing, "Jumlah nilai kosong per kolom (data mentah)")

    ratings = clean_ratings(raw_r[RATING_COLS], c)
    links = clean_links(raw_l[LINK_COLS], c)
    ratings, links = cross_check(ratings, links, c)

    CLEAN_RATINGS.parent.mkdir(parents=True, exist_ok=True)
    ratings[RATING_COLS].to_csv(CLEAN_RATINGS, index=False)
    links[LINK_COLS].sort_values("movieId").to_csv(CLEAN_LINKS, index=False)

    steps = pd.DataFrame(c.steps)
    save_table("cleaning_steps", steps)
    dropped = pd.concat(c.dropped, ignore_index=True) if c.dropped else pd.DataFrame(
        columns=["_row", "file", "alasan"])
    dropped = dropped.rename(columns={"_row": "baris_di_csv_asli"})
    dropped.to_csv(REPORTS_DIR / "cleaning_dropped_rows.csv", index=False)

    summary = {
        "ratings": {"baris_mentah": len(raw_r), "baris_bersih": len(ratings),
                    "dibuang": len(raw_r) - len(ratings),
                    "jumlah_user": int(ratings["userId"].nunique()),
                    "jumlah_film": int(ratings["movieId"].nunique())},
        "links": {"baris_mentah": len(raw_l), "baris_bersih": len(links),
                  "dibuang": len(raw_l) - len(links),
                  "film_tanpa_tmdbId": int(links["tmdbId"].isna().sum())},
        "output": [str(CLEAN_RATINGS.name), str(CLEAN_LINKS.name)],
    }
    save_json("cleaning_summary.json", summary)
    log.step("Menyimpan data bersih",
             f"Data bersih disimpan terpisah di `backend/data/processed/` (`{CLEAN_RATINGS.name}`, "
             f"`{CLEAN_LINKS.name}`). Baris yang dibuang beserta alasannya ada di "
             "`reports/cleaning_dropped_rows.csv`.",
             {"ratings mentah → bersih": f"{len(raw_r)} → {len(ratings)}",
              "links mentah → bersih": f"{len(raw_l)} → {len(links)}",
              "user": summary["ratings"]["jumlah_user"], "film": summary["ratings"]["jumlah_film"]})
    log.table(steps, "Ringkasan langkah cleaning")
    print(f"Selesai. ratings {len(raw_r)} -> {len(ratings)}, links {len(raw_l)} -> {len(links)}")


if __name__ == "__main__":
    main()
