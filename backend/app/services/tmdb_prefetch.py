"""Isi cache TMDB di disk untuk semua film di links (sekali jalan, ~9 ribu request, beberapa menit).

    python -m app.services.tmdb_prefetch

Setelah itu halaman jelajah dan detail film tidak perlu menunggu TMDB. Aman dijalankan ulang: film yang
sudah ada di cache dilewati.
"""

from __future__ import annotations

import asyncio
import time

from app.main import load_imdb_map
from app.recommender.data import load_tmdb_map
from app.services.tmdb import create_tmdb_client


async def main(batch: int = 200) -> None:
    tmdb = create_tmdb_client()
    if not tmdb.configured:
        print("TMDB_API_KEY belum diisi di backend/.env")
        return
    tmdb_map, imdb = load_tmdb_map(), load_imdb_map()
    todo = [(m, t) for m, t in tmdb_map.items() if tmdb.cached(t) is None]
    print(f"{len(tmdb_map)} film, {len(todo)} belum ada di cache")
    t0 = time.time()
    for i in range(0, len(todo), batch):
        part = todo[i : i + batch]
        await tmdb.many([t for _, t in part], [imdb.get(m) for m, _ in part])
        print(f"  {min(i + batch, len(todo))}/{len(todo)}  ({time.time() - t0:.0f} s)", flush=True)
    await tmdb.aclose()


if __name__ == "__main__":
    asyncio.run(main())
