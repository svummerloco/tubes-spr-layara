"""HistoryRepo: baca dari Supabase, jatuh ke CSV lokal kalau Supabase gagal atau kosong."""

import asyncio

import httpx
import pandas as pd

from app.services.history import HistoryRepo

CSV = pd.DataFrame({"user_id": [7, 7, 7, 8], "item_id": [10, 20, 30, 10], "rating": [3.0, 5.0, 4.0, 1.0]})


def make_repo(handler) -> HistoryRepo:
    repo = HistoryRepo.__new__(HistoryRepo)  # tanpa membaca .env / file CSV asli
    repo._df = CSV
    repo.last_source = "csv"
    repo._client = (
        httpx.AsyncClient(base_url="https://x.supabase.co/rest/v1", transport=httpx.MockTransport(handler))
        if handler
        else None
    )
    return repo


def run(repo: HistoryRepo, user_id: int = 7):
    async def go():
        try:
            return await repo.top_rated(user_id, limit=2)
        finally:
            await repo.aclose()

    return asyncio.run(go())


def test_reads_supabase_and_filters_by_user():
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen.update(request.url.params)
        return httpx.Response(200, json=[{"movie_id": 99, "rating": 4.5}])

    repo = make_repo(handler)
    assert run(repo) == [(99, 4.5)]
    assert repo.last_source == "supabase"
    assert seen["user_id"] == "eq.7" and seen["order"] == "rating.desc,movie_id.asc"


def test_falls_back_to_csv_on_http_error():
    # Mis. 401 permission denied (grant hilang) atau Supabase sedang mati.
    repo = make_repo(lambda request: httpx.Response(401, json={"code": "42501"}))
    assert run(repo) == [(20, 5.0), (30, 4.0)]
    assert repo.last_source == "csv"


def test_falls_back_to_csv_when_supabase_empty():
    repo = make_repo(lambda request: httpx.Response(200, json=[]))
    assert run(repo) == [(20, 5.0), (30, 4.0)]
    assert repo.last_source == "csv"


def test_csv_only_when_supabase_not_configured():
    repo = make_repo(None)
    assert repo.source == "csv"
    assert run(repo) == [(20, 5.0), (30, 4.0)]
