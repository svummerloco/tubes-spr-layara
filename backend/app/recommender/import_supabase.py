"""Impor CSV hasil export_supabase ke tabel Supabase (lihat supabase/schema.sql).

    python -m app.recommender.export_supabase   # buat data/processed/movies.csv & ratings.csv
    python -m app.recommender.import_supabase   # COPY ke public.movies lalu public.ratings

Butuh SUPABASE_DB_URL (connection string Postgres, Session pooler) di backend/.env. Nilainya tidak
pernah dicetak. Impor berjalan dalam satu transaksi: kalau tabel sudah berisi, skrip berhenti
kecuali diberi --replace (isi lama dihapus dulu). Setelah impor, jumlah baris dicocokkan dengan CSV.
"""

from __future__ import annotations

import argparse
import csv
import os
import re
from pathlib import Path

from app.config import BASE_DIR  # memuat backend/.env

PROCESSED = BASE_DIR / "data" / "processed"
TABLES = [  # urutan penting: ratings punya foreign key ke movies
    ("movies", PROCESSED / "movies.csv", ["movie_id", "imdb_id", "tmdb_id"]),
    ("ratings", PROCESSED / "ratings.csv", ["user_id", "movie_id", "rating", "rated_at"]),
]


def csv_rows(path: Path) -> int:
    with path.open(newline="", encoding="utf-8") as f:
        return sum(1 for _ in csv.reader(f)) - 1


def scrub(message: str, secret: str) -> str:
    """Hapus connection string/password dari pesan error sebelum dicetak."""
    out = message.replace(secret, "<SUPABASE_DB_URL>")
    return re.sub(r"postgres(?:ql)?://\S+", "<SUPABASE_DB_URL>", out)


def main() -> None:
    p = argparse.ArgumentParser(description="Impor CSV Layara ke Supabase")
    p.add_argument("--replace", action="store_true", help="hapus isi tabel dulu kalau sudah ada data")
    args = p.parse_args()

    url = os.getenv("SUPABASE_DB_URL", "").strip()
    if not url.startswith(("postgresql://", "postgres://")):
        raise SystemExit("SUPABASE_DB_URL belum diisi connection string Postgres di backend/.env")
    for _, path, _ in TABLES:
        if not path.exists():
            raise SystemExit(f"{path.name} belum ada. Jalankan dulu: python -m app.recommender.export_supabase")

    import psycopg

    try:
        with psycopg.connect(url, connect_timeout=15) as conn, conn.cursor() as cur:
            existing = {}
            for table, _, _ in TABLES:
                cur.execute(f"select count(*) from public.{table}")
                existing[table] = cur.fetchone()[0]
            if any(existing.values()):
                if not args.replace:
                    raise SystemExit(f"Tabel sudah berisi {existing}. Pakai --replace untuk mengganti isinya.")
                cur.execute("truncate public.ratings, public.movies")

            for table, path, cols in TABLES:
                with path.open("rb") as f, cur.copy(
                    f"copy public.{table} ({', '.join(cols)}) from stdin with (format csv, header true)"
                ) as copy:
                    while chunk := f.read(1 << 16):
                        copy.write(chunk)
                print(f"{table}: COPY selesai")

            ok = True
            for table, path, _ in TABLES:
                cur.execute(f"select count(*) from public.{table}")
                db, expected = cur.fetchone()[0], csv_rows(path)
                ok &= db == expected
                print(f"{table}: database {db} baris, CSV {expected} baris -> {'cocok' if db == expected else 'BEDA'}")
            if not ok:
                conn.rollback()
                raise SystemExit("Jumlah baris tidak cocok, impor dibatalkan (rollback).")
    except psycopg.Error as e:
        raise SystemExit(f"Gagal: {type(e).__name__}: {scrub(str(e), url)}") from None


if __name__ == "__main__":
    main()
