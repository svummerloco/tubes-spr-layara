"""Konfigurasi dibaca dari backend/.env (tidak ada secret yang ditulis di kode)."""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent  # folder backend/
load_dotenv(BASE_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    tmdb_api_key: str | None
    supabase_url: str | None
    supabase_anon_key: str | None
    supabase_db_url: str | None
    frontend_origin: str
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
    frontend_origin=_get("FRONTEND_ORIGIN") or "http://localhost:5173",
    model_path=BASE_DIR / (_get("MODEL_PATH") or "models/cluster_cf.joblib"),
)
