"""Klien TMDB. API key hanya dibaca dari backend/.env dan tidak pernah dikirim ke browser."""

from __future__ import annotations

import asyncio
import logging

import httpx

from app.config import settings

log = logging.getLogger(__name__)

BASE_URL = "https://api.themoviedb.org/3"
IMAGE_BASE = "https://image.tmdb.org/t/p/w342"


class TmdbClient:
    def __init__(self, api_key: str | None) -> None:
        self._key = api_key
        self._cache: dict[int, dict[str, str | None]] = {}
        self._sem = asyncio.Semaphore(8)
        headers, params = {"accept": "application/json"}, {}
        if api_key and api_key.startswith("eyJ"):
            headers["Authorization"] = f"Bearer {api_key}"  # v4 Read Access Token
        elif api_key:
            params["api_key"] = api_key  # v3 API key
        self._client = httpx.AsyncClient(base_url=BASE_URL, headers=headers, params=params, timeout=8.0)

    @property
    def configured(self) -> bool:
        return bool(self._key)

    async def movie(self, tmdb_id: int, imdb_id: str | None = None) -> dict[str, str | None]:
        """Judul, poster, tahun, sinopsis. Kalau gagal, kembalikan dict kosong (UI tetap jalan)."""
        if not self._key:
            return {}
        if tmdb_id in self._cache:
            return self._cache[tmdb_id]
        async with self._sem:
            try:
                r = await self._client.get(f"/movie/{tmdb_id}", params={"language": "en-US"})
                if r.status_code == 404 and imdb_id:
                    # tmdbId di links.csv kadang salah/bukan film (mis. miniseri). Cari lewat IMDb id.
                    d = await self._find_by_imdb(imdb_id)
                else:
                    r.raise_for_status()
                    d = r.json()
            except httpx.HTTPError as e:
                # Jangan log URL lengkap: bisa berisi api_key
                log.warning("TMDB gagal untuk tmdb_id=%s: %s", tmdb_id, type(e).__name__)
                return {}
        if not d:
            return {}
        info = {
            "title": d.get("title") or d.get("name"),
            "poster_url": f"{IMAGE_BASE}{d['poster_path']}" if d.get("poster_path") else None,
            "release_year": (d.get("release_date") or d.get("first_air_date") or "")[:4] or None,
            "overview": d.get("overview"),
        }
        self._cache[tmdb_id] = info
        return info

    async def _find_by_imdb(self, imdb_id: str) -> dict | None:
        r = await self._client.get(f"/find/{imdb_id}", params={"external_source": "imdb_id", "language": "en-US"})
        r.raise_for_status()
        j = r.json()
        hits = j.get("movie_results") or j.get("tv_results") or []
        return hits[0] if hits else None

    async def many(
        self, tmdb_ids: list[int | None], imdb_ids: list[str | None] | None = None
    ) -> list[dict[str, str | None]]:
        imdb_ids = imdb_ids or [None] * len(tmdb_ids)

        async def one(t: int | None, imdb: str | None) -> dict[str, str | None]:
            return await self.movie(t, imdb) if t else {}
        return list(await asyncio.gather(*(one(t, i) for t, i in zip(tmdb_ids, imdb_ids))))

    async def aclose(self) -> None:
        await self._client.aclose()


def create_tmdb_client() -> TmdbClient:
    return TmdbClient(settings.tmdb_api_key)
