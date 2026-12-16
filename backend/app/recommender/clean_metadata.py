"""Cleaning dataset pelengkap: movies_metadata.csv, credits.csv, keywords.csv.

    python -m app.recommender.clean_metadata

Input  (hanya dibaca, tidak diubah): SPR/datasets/movies_metadata.csv, credits.csv, keywords.csv
Output (data bersih)               : backend/data/processed/movies_metadata_clean.csv,
                                     credits_clean.csv, keywords_clean.csv
Laporan                            : backend/reports/cleaning_metadata_*.{md,csv,json}

Model rekomendasi saat ini tidak memakai file-file ini (hanya ratings + links), jadi cleaning ini
tidak mengubah hasil training. Data bersihnya disiapkan untuk penjelasan data di laporan dan untuk
fitur berbasis genre/sinopsis nanti. Kolom bertipe list-of-dict (teks Python) diurai dengan
ast.literal_eval lalu diratakan menjadi teks dipisah " | " supaya mudah dibaca di Excel.
"""

from __future__ import annotations

import ast
from typing import Any

import numpy as np
import pandas as pd

from app.recommender.clean import Cleaner, _is_positive_int, missing_table
from app.recommender.data import CLEAN_LINKS, DATASETS_DIR, PROCESSED_DIR
from app.recommender.report import REPORTS_DIR, StepLog, save_json, save_table

RAW_METADATA = DATASETS_DIR / "movies_metadata.csv"
RAW_CREDITS = DATASETS_DIR / "credits.csv"
RAW_KEYWORDS = DATASETS_DIR / "keywords.csv"

CLEAN_METADATA = PROCESSED_DIR / "movies_metadata_clean.csv"
CLEAN_CREDITS = PROCESSED_DIR / "credits_clean.csv"
CLEAN_KEYWORDS = PROCESSED_DIR / "keywords_clean.csv"

SEP = " | "
TOP_CAST = 5


def parse_list(text: str) -> list[dict[str, Any]] | None:
    """Teks seperti "[{'id': 16, 'name': 'Animation'}]" -> list. None kalau rusak."""
    text = (text or "").strip()
    if not text:
        return []
    try:
        value = ast.literal_eval(text)
    except (ValueError, SyntaxError, MemoryError, RecursionError):
        return None
    if isinstance(value, dict):  # belongs_to_collection berupa satu dict
        return [value]
    return value if isinstance(value, list) else None


def names(items: list[dict[str, Any]] | None, limit: int | None = None) -> str:
    if not items:
        return ""
    out = [str(i.get("name", "")).strip() for i in items if isinstance(i, dict) and i.get("name")]
    return SEP.join(out[:limit] if limit else out)


def tmdb_id_valid(df: pd.DataFrame, c: Cleaner, f: str) -> pd.DataFrame:
    tid = pd.to_numeric(df["id"].str.strip(), errors="coerce")
    df = c.apply(df, _is_positive_int(tid), f, "Validasi id (tmdbId)",
                 "`id` adalah tmdbId dan harus bilangan bulat positif. Baris yang bergeser kolom "
                 "(mis. `id` berisi tanggal) dibuang.")
    df["id"] = pd.to_numeric(df["id"].str.strip()).astype("int64")
    return c.apply(df, ~df.duplicated(subset=["id"], keep="first"), f, "Buang id duplikat",
                   "Satu tmdbId hanya boleh satu baris; baris pertama disimpan.")


def clean_metadata(raw: pd.DataFrame, c: Cleaner) -> pd.DataFrame:
    f = "movies_metadata"
    df = raw.copy()
    df["_row"] = np.arange(2, len(df) + 2)
    df = tmdb_id_valid(df, c, f)

    title = df["title"].str.strip()
    df = c.apply(df, title != "", f, "Buang film tanpa judul",
                 "Film tanpa `title` tidak bisa ditampilkan dan biasanya baris rusak.")

    genres = df["genres"].map(parse_list)
    df = c.apply(df, genres.notna(), f, "Buang baris dengan kolom genres rusak",
                 "`genres` harus berupa list yang valid.")
    df["genres"] = df["genres"].map(lambda s: names(parse_list(s)))
    df["belongs_to_collection"] = df["belongs_to_collection"].map(lambda s: names(parse_list(s)))
    for col in ("production_companies", "production_countries", "spoken_languages"):
        df[col] = df[col].map(lambda s: names(parse_list(s)))

    num_cols = ["budget", "revenue", "popularity", "runtime", "vote_average", "vote_count"]
    for col in num_cols:
        df[col] = pd.to_numeric(df[col].str.strip(), errors="coerce")
    zero_money = {col: int((df[col] == 0).sum()) for col in ("budget", "revenue")}
    df[["budget", "revenue"]] = df[["budget", "revenue"]].where(df[["budget", "revenue"]] > 0)
    zero_runtime = int((df["runtime"] == 0).sum())
    df["runtime"] = df["runtime"].where(df["runtime"] > 0)
    c.note(f, "Ubah kolom angka & nilai 0 menjadi kosong",
           "`budget`, `revenue`, `popularity`, `runtime`, `vote_average`, `vote_count` dijadikan angka. "
           "Nilai 0 pada `budget`, `revenue`, dan `runtime` berarti tidak diketahui, jadi dikosongkan "
           "(bukan dibuang) agar tidak merusak rata-rata.",
           {"baris": len(df), "budget 0 -> kosong": zero_money["budget"],
            "revenue 0 -> kosong": zero_money["revenue"], "runtime 0 -> kosong": zero_runtime})

    date = pd.to_datetime(df["release_date"].str.strip(), errors="coerce", format="%Y-%m-%d")
    df["release_date"] = date.dt.strftime("%Y-%m-%d")
    df["release_year"] = date.dt.year.astype("Int64")
    c.note(f, "Validasi release_date",
           "Tanggal rilis diubah ke format YYYY-MM-DD, tanggal tidak valid dikosongkan, dan kolom "
           "`release_year` ditambahkan.",
           {"baris": len(df), "tanggal kosong/tidak valid": int(date.isna().sum())})

    for col in ("adult", "video"):
        df[col] = df[col].str.strip().str.lower().map({"true": True, "false": False})
    imdb = df["imdb_id"].str.strip()
    df["imdb_id"] = imdb.where(imdb.str.fullmatch(r"tt\d{7,8}", na=False))
    for col in ("overview", "tagline", "homepage", "original_title", "poster_path", "status"):
        df[col] = df[col].str.strip().replace("", pd.NA)
    df["title"] = df["title"].str.strip()
    df = df.rename(columns={"id": "tmdb_id"})
    return df


def clean_credits(raw: pd.DataFrame, c: Cleaner) -> pd.DataFrame:
    f = "credits"
    df = raw.copy()
    df["_row"] = np.arange(2, len(df) + 2)
    df = tmdb_id_valid(df, c, f)

    cast = df["cast"].map(parse_list)
    crew = df["crew"].map(parse_list)
    df = c.apply(df, cast.notna() & crew.notna(), f, "Buang baris dengan cast/crew rusak",
                 "Kolom `cast` dan `crew` harus berupa list yang valid.")
    cast, crew = cast[df.index], crew[df.index]

    def by_order(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return sorted(items, key=lambda x: x.get("order", 1_000_000))

    out = pd.DataFrame({
        "tmdb_id": df["id"],
        "cast_top": cast.map(lambda x: names(by_order(x), TOP_CAST)),
        "cast_count": cast.map(len),
        "director": crew.map(lambda x: SEP.join(i.get("name", "") for i in x if i.get("job") == "Director")),
        "crew_count": crew.map(len),
        "_row": df["_row"],
    })
    empty = (out["cast_count"] == 0) & (out["crew_count"] == 0)
    c.note(f, "Ratakan cast & crew",
           f"Dari list cast diambil {TOP_CAST} pemeran utama (urut `order`), dari crew diambil sutradara "
           "(`job == Director`). Jumlah cast/crew disimpan. Baris tanpa cast dan crew tetap disimpan.",
           {"baris": len(out), "tanpa cast & crew": int(empty.sum()),
            "tanpa sutradara": int((out["director"] == "").sum())})
    return out


def clean_keywords(raw: pd.DataFrame, c: Cleaner) -> pd.DataFrame:
    f = "keywords"
    df = raw.copy()
    df["_row"] = np.arange(2, len(df) + 2)
    df = tmdb_id_valid(df, c, f)
    kw = df["keywords"].map(parse_list)
    df = c.apply(df, kw.notna(), f, "Buang baris dengan keywords rusak",
                 "Kolom `keywords` harus berupa list yang valid.")
    out = pd.DataFrame({"tmdb_id": df["id"], "keywords": kw[df.index].map(names),
                        "keyword_count": kw[df.index].map(len), "_row": df["_row"]})
    c.note(f, "Ratakan keywords", "List keyword diubah menjadi teks dipisah ` | `.",
           {"baris": len(out), "tanpa keyword": int((out["keyword_count"] == 0).sum())})
    return out


def main() -> None:
    for path in (RAW_METADATA, RAW_CREDITS, RAW_KEYWORDS):
        if not path.exists():
            raise SystemExit(f"File mentah tidak ditemukan: {path}")

    log = StepLog("Log Cleaning Dataset Pelengkap (metadata, credits, keywords)",
                  filename="cleaning_metadata_log.md")
    c = Cleaner(log)

    read = dict(dtype=str, keep_default_na=False)
    raw_m = pd.read_csv(RAW_METADATA, low_memory=False, **read)
    raw_c = pd.read_csv(RAW_CREDITS, **read)
    raw_k = pd.read_csv(RAW_KEYWORDS, **read)
    missing = pd.concat([missing_table(raw_m, "movies_metadata"), missing_table(raw_c, "credits"),
                         missing_table(raw_k, "keywords")], ignore_index=True)
    save_table("cleaning_metadata_missing_values", missing)
    log.step("Memuat data mentah",
             "Membaca tiga file sebagai teks agar nilai rusak terdeteksi. File asli tidak diubah.",
             {"baris movies_metadata": len(raw_m), "baris credits": len(raw_c),
              "baris keywords": len(raw_k)})
    log.table(missing, "Jumlah nilai kosong per kolom (data mentah)")

    meta = clean_metadata(raw_m, c)
    credits = clean_credits(raw_c, c)
    keywords = clean_keywords(raw_k, c)

    known = set(meta["tmdb_id"])
    credits = c.apply(credits, credits["tmdb_id"].isin(known), "credits",
                      "Cocokkan dengan movies_metadata",
                      "Credits untuk tmdbId yang tidak ada di movies_metadata bersih dibuang.")
    keywords = c.apply(keywords, keywords["tmdb_id"].isin(known), "keywords",
                       "Cocokkan dengan movies_metadata",
                       "Keywords untuk tmdbId yang tidak ada di movies_metadata bersih dibuang.")

    # Informasi saja: berapa film di data rating (links_clean) yang punya metadata.
    coverage: dict[str, int] = {}
    if CLEAN_LINKS.exists():
        links = pd.read_csv(CLEAN_LINKS)
        rated = links["tmdbId"].dropna().astype("int64")
        coverage = {"film_di_links_clean": int(len(links)),
                    "punya_tmdbId": int(len(rated)),
                    "punya_metadata_bersih": int(rated.isin(known).sum())}

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    meta_cols = ["tmdb_id", "imdb_id", "title", "original_title", "original_language", "release_date",
                 "release_year", "genres", "runtime", "overview", "tagline", "belongs_to_collection",
                 "production_companies", "production_countries", "spoken_languages", "budget", "revenue",
                 "popularity", "vote_average", "vote_count", "status", "adult", "video", "poster_path",
                 "homepage"]
    meta.sort_values("tmdb_id")[meta_cols].to_csv(CLEAN_METADATA, index=False)
    credits.drop(columns="_row").sort_values("tmdb_id").to_csv(CLEAN_CREDITS, index=False)
    keywords.drop(columns="_row").sort_values("tmdb_id").to_csv(CLEAN_KEYWORDS, index=False)

    steps = pd.DataFrame(c.steps)
    save_table("cleaning_metadata_steps", steps)
    dropped = pd.concat(c.dropped, ignore_index=True) if c.dropped else pd.DataFrame(
        columns=["_row", "file", "alasan"])
    # Simpan identitas baris saja (cast/crew mentah bisa ratusan KB per baris).
    keep_cols = [col for col in ("_row", "file", "alasan", "id", "tmdb_id", "title") if col in dropped.columns]
    dropped[keep_cols].rename(columns={"_row": "baris_di_csv_asli"}).to_csv(
        REPORTS_DIR / "cleaning_metadata_dropped_rows.csv", index=False)

    summary = {
        "movies_metadata": {"baris_mentah": len(raw_m), "baris_bersih": len(meta),
                            "dibuang": len(raw_m) - len(meta)},
        "credits": {"baris_mentah": len(raw_c), "baris_bersih": len(credits),
                    "dibuang": len(raw_c) - len(credits)},
        "keywords": {"baris_mentah": len(raw_k), "baris_bersih": len(keywords),
                     "dibuang": len(raw_k) - len(keywords)},
        "cakupan_film_rating": coverage,
        "output": [CLEAN_METADATA.name, CLEAN_CREDITS.name, CLEAN_KEYWORDS.name],
    }
    save_json("cleaning_metadata_summary.json", summary)
    log.step("Menyimpan data bersih",
             "Data bersih disimpan di `backend/data/processed/`. Baris yang dibuang beserta alasannya "
             "ada di `reports/cleaning_metadata_dropped_rows.csv`.",
             {"movies_metadata": f"{len(raw_m)} → {len(meta)}",
              "credits": f"{len(raw_c)} → {len(credits)}",
              "keywords": f"{len(raw_k)} → {len(keywords)}", **coverage})
    log.table(steps, "Ringkasan langkah cleaning")
    print(f"Selesai. metadata {len(raw_m)} -> {len(meta)}, credits {len(raw_c)} -> {len(credits)}, "
          f"keywords {len(raw_k)} -> {len(keywords)}")


if __name__ == "__main__":
    main()
