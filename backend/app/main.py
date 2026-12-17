"""API Layara. Jalankan dari folder backend/:  uvicorn app.main:app --reload"""

from __future__ import annotations

import asyncio
import json
import logging
from contextlib import asynccontextmanager
from typing import Annotated, Any, AsyncIterator

from fastapi import FastAPI, HTTPException, Path, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app.config import settings
from app.recommender.model import ClusterCF
from app.recommender.data import DEFAULT_LINKS
from app.recommender.report import REPORTS_DIR
from app.schemas import (
    HealthResponse, RatedMovie, RecommendationResponse, RecommendedMovie, ShowcaseMovie, ShowcaseResponse, UsersMeta,
)
from app.services.history import HistoryRepo
from app.services.showcase import Showcase, compute_showcase
from app.services.tmdb import create_tmdb_client

logging.basicConfig(level=logging.INFO)
# httpx mencatat URL lengkap di level INFO, termasuk ?api_key= TMDB. Jangan sampai bocor ke terminal.
logging.getLogger("httpx").setLevel(logging.WARNING)
log = logging.getLogger("layara")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    app.state.model = None
    if settings.model_path.exists():
        app.state.model = ClusterCF.load(settings.model_path)
        log.info("Model dimuat: %s", settings.model_path.name)
    else:
        log.warning("Model belum ada. Jalankan: python -m app.recommender.train")
    app.state.imdb_map = load_imdb_map()
    app.state.tmdb = create_tmdb_client()
    app.state.history = HistoryRepo()
    df = app.state.history.ratings
    app.state.showcase = compute_showcase(df, n=12) if df is not None else None
    # Isi cache TMDB untuk film landing page di latar, supaya pengunjung pertama tidak menunggu ~2 detik.
    warm = asyncio.create_task(warm_showcase(app))
    yield
    warm.cancel()
    await app.state.tmdb.aclose()
    await app.state.history.aclose()


async def warm_showcase(app: FastAPI) -> None:
    sc: Showcase | None = app.state.showcase
    if sc is None or not app.state.tmdb.configured:
        return
    tmdb_map = app.state.model.tmdb_map if app.state.model is not None else {}
    items = sc.most_watched + sc.top_rated
    try:
        await app.state.tmdb.many(
            [tmdb_map.get(x.item_id) for x in items], [app.state.imdb_map.get(x.item_id) for x in items]
        )
        log.info("Cache TMDB landing page siap (%d film)", len(items))
    except Exception as e:  # pemanasan saja: kegagalan tidak boleh menjatuhkan server
        log.warning("Pemanasan cache TMDB gagal (%s)", type(e).__name__)


def load_imdb_map() -> dict[int, str]:
    """movieId -> 'tt0185906', untuk cadangan pencarian TMDB kalau tmdbId tidak ditemukan."""
    if not DEFAULT_LINKS.exists():
        return {}
    import pandas as pd

    df = pd.read_csv(DEFAULT_LINKS, usecols=["movieId", "imdbId"], dtype={"imdbId": str}).dropna()
    return {int(m): f"tt{str(i).zfill(7)}" for m, i in zip(df["movieId"], df["imdbId"])}


app = FastAPI(title="Layara API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_methods=["GET"],
    allow_headers=["*"],
)


def get_model(request: Request) -> ClusterCF:
    model: ClusterCF | None = request.app.state.model
    if model is None:
        raise HTTPException(status_code=503, detail="Model belum dilatih")
    return model


@app.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
async def root() -> RedirectResponse:
    return RedirectResponse(url="/docs")


@app.get("/api/health", response_model=HealthResponse)
async def health(request: Request) -> HealthResponse:
    return HealthResponse(
        status="ok",
        model_loaded=request.app.state.model is not None,
        tmdb_configured=request.app.state.tmdb.configured,
        supabase_configured=request.app.state.history.source == "supabase",
    )


STATIC_CACHE = "public, max-age=600"  # isi dataset tidak berubah selama server jalan


@app.get("/api/users/meta", response_model=UsersMeta)
async def users_meta(request: Request, response: Response) -> UsersMeta:
    response.headers["Cache-Control"] = STATIC_CACHE
    model = get_model(request)
    ids = model.user_ids
    return UsersMeta(
        n_users=len(ids), min_user_id=int(ids.min()), max_user_id=int(ids.max()),
        sample_user_ids=[int(x) for x in ids[:: max(1, len(ids) // 8)][:8]],
    )


@app.get("/api/users/{user_id}/recommendations", response_model=RecommendationResponse)
async def recommend(
    request: Request,
    user_id: Annotated[int, Path(gt=0, le=10_000_000)],
    k: Annotated[int, Query(ge=1, le=50)] = 10,
) -> RecommendationResponse:
    model = get_model(request)
    if not model.has_user(user_id):
        raise HTTPException(status_code=404, detail=f"User ID {user_id} tidak ada di dataset")

    cluster, recs = model.recommend_for_user(user_id, k)
    history = await request.app.state.history.top_rated(user_id, limit=10)

    tmdb = request.app.state.tmdb
    imdb = request.app.state.imdb_map
    rec_info = await tmdb.many([model.tmdb_map.get(i) for i, _ in recs], [imdb.get(i) for i, _ in recs])
    hist_info = await tmdb.many([model.tmdb_map.get(i) for i, _ in history], [imdb.get(i) for i, _ in history])

    return RecommendationResponse(
        user_id=user_id,
        cluster=cluster,
        k=k,
        history_source=request.app.state.history.last_source,
        history=[
            RatedMovie(item_id=i, tmdb_id=model.tmdb_map.get(i), rating=r, **info)
            for (i, r), info in zip(history, hist_info)
        ],
        items=[
            RecommendedMovie(item_id=i, tmdb_id=model.tmdb_map.get(i), rank=n, predicted_rating=round(s, 3), **info)
            for n, ((i, s), info) in enumerate(zip(recs, rec_info), start=1)
        ],
    )


@app.get("/api/movies/showcase", response_model=ShowcaseResponse)
async def showcase(request: Request, response: Response) -> ShowcaseResponse:
    """Film untuk landing page sebelum user memasukkan ID: terbanyak dirating dan rating tertinggi."""
    sc: Showcase | None = request.app.state.showcase
    if sc is None:
        raise HTTPException(status_code=503, detail="Data rating belum tersedia")
    model: ClusterCF | None = request.app.state.model
    tmdb_map = model.tmdb_map if model is not None else {}
    imdb = request.app.state.imdb_map

    async def enrich(items: list) -> list[ShowcaseMovie]:
        info = await request.app.state.tmdb.many(
            [tmdb_map.get(x.item_id) for x in items], [imdb.get(x.item_id) for x in items]
        )
        return [
            ShowcaseMovie(item_id=x.item_id, tmdb_id=tmdb_map.get(x.item_id), n_ratings=x.n_ratings,
                          avg_rating=x.avg_rating, **i)
            for x, i in zip(items, info)
        ]

    response.headers["Cache-Control"] = STATIC_CACHE
    return ShowcaseResponse(
        most_watched=await enrich(sc.most_watched),
        top_rated=await enrich(sc.top_rated),
        n_ratings=sc.n_ratings, n_users=sc.n_users, n_movies=sc.n_movies,
    )


@app.get("/api/metrics")
async def metrics() -> dict[str, Any]:
    """Hasil cross validation terakhir (reports/metrics.json) untuk ditampilkan di UI."""
    path = REPORTS_DIR / "metrics.json"
    if not path.exists():
        raise HTTPException(status_code=404, detail="Belum ada hasil evaluasi")
    return json.loads(path.read_text(encoding="utf-8"))
