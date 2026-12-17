"""Konfigurasi dibaca dari backend/.env (tidak ada secret yang ditulis di kode)."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent  # folder backend/
load_dotenv(BASE_DIR / ".env")
# Folder data yang ditulis saat jalan (processed, cache, activity). Di Vercel diarahkan ke /tmp.
DATA_DIR = Path(os.getenv("LAYARA_DATA_DIR", "").strip() or BASE_DIR / "data")


@dataclass(frozen=True)
class Settings:
    tmdb_api_key: str | None
    supabase_url: str | None
    supabase_anon_key: str | None
    supabase_db_url: str | None
    frontend_origins: list[str]
    frontend_origin_regex: str | None
    model_path: Path


def _get(name: str) -> str | None:
    value = os.getenv(name, "").strip()
    return value or None


settings = Settings(
    tmdb_api_key=_get("TMDB_API_KEY"),
    supabase_url=(_get("SUPABASE_URL") or "").rstrip("/") or None,
    supabase_anon_key=_get("SUPABASE_ANON_KEY"),
    # Koneksi Postgres untuk menulis riwayat tonton & review (hanya backend; nilainya tidak pernah dicetak).
    supabase_db_url=_get("SUPABASE_DB_URL"),
    # Boleh beberapa origin dipisah koma, mis. "https://layara.vercel.app,http://localhost:5173".
    frontend_origins=[
        o.strip().rstrip("/") for o in (_get("FRONTEND_ORIGIN") or "http://localhost:5173").split(",") if o.strip()
    ],
    # Opsional: regex untuk URL preview Vercel, mis. "https://layara-[a-z0-9-]+\.vercel\.app".
    frontend_origin_regex=_get("FRONTEND_ORIGIN_REGEX"),
    model_path=BASE_DIR / (_get("MODEL_PATH") or "models/cluster_cf.joblib"),
)
