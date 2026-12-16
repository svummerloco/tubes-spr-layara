"""Riwayat rating active user: dari Supabase kalau dikonfigurasi, kalau tidak (atau kalau Supabase gagal) dari CSV lokal."""

from __future__ import annotations

import logging

import httpx
import pandas as pd

from app.config import settings
from app.recommender.data import DEFAULT_RATINGS, load_ratings

log = logging.getLogger(__name__)


class HistoryRepo:
    def __init__(self) -> None:
        self._client: httpx.AsyncClient | None = None
        self._df: pd.DataFrame | None = None
        self.last_source = "csv"
        if settings.supabase_url and settings.supabase_anon_key:
            # Anon key bersifat publik; akses dibatasi RLS (tabel hanya bisa dibaca).
            self._client = httpx.AsyncClient(
                base_url=f"{settings.supabase_url}/rest/v1",
                headers={
                    "apikey": settings.supabase_anon_key,
                    "Authorization": f"Bearer {settings.supabase_anon_key}",
                },
                timeout=8.0,
            )
        # CSV selalu dimuat sebagai cadangan: kalau tabel Supabase belum diimpor (404) riwayat tidak kosong.
        if DEFAULT_RATINGS.exists():
            self._df = load_ratings(DEFAULT_RATINGS)

    @property
    def ratings(self) -> pd.DataFrame | None:
        """Ratings CSV lokal (dipakai juga untuk daftar film landing page)."""
        return self._df

    @property
    def source(self) -> str:
        return "supabase" if self._client else "csv"

    async def top_rated(self, user_id: int, limit: int = 10) -> list[tuple[int, float]]:
        """[(item_id, rating)] urut rating tertinggi."""
        if self._client:
            try:
                r = await self._client.get(
                    "/ratings",
                    params={
                        "select": "movie_id,rating",
                        "user_id": f"eq.{int(user_id)}",  # int() mencegah injeksi filter PostgREST
                        "order": "rating.desc,movie_id.asc",
                        "limit": str(limit),
                    },
                )
                r.raise_for_status()
                rows = r.json()
                if rows or self._df is None:
                    self.last_source = "supabase"
                    return [(int(x["movie_id"]), float(x["rating"])) for x in rows]
                # Tabel ada tapi kosong untuk user ini (mis. impor CSV belum lengkap): pakai CSV lokal.
                log.warning("Supabase tidak punya riwayat user %s, pakai CSV lokal", user_id)
            except httpx.HTTPError as e:
                log.warning("Supabase gagal (%s), pakai CSV lokal", type(e).__name__)
        self.last_source = "csv"
        if self._df is None:
            return []
        rows = self._df[self._df["user_id"] == user_id].sort_values(["rating", "item_id"], ascending=[False, True])
        return [(int(i), float(r)) for i, r in zip(rows["item_id"].head(limit), rows["rating"].head(limit))]

    async def aclose(self) -> None:
        if self._client:
            await self._client.aclose()
