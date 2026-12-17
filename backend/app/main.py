"""API Layara. Jalankan dari folder backend/:  uvicorn app.main:app --reload"""

from __future__ import annotations

import asyncio
import json
import logging
from contextlib import asynccontextmanager
from typing import Annotated, Any, AsyncIterator

from fastapi import FastAPI, HTTPException, Path, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import RedirectResponse

from app.config import settings
from app.recommender.model import ClusterCF
from app.recommender.data import DEFAULT_LINKS
from app.recommender.report import REPORTS_DIR
from app.schemas import (
    BrowseResponse, HealthResponse, MovieDetail, RatedMovie, RecommendationResponse, RecommendedMovie, ReviewIn,
    ReviewSaved, ShowcaseMovie, ShowcaseResponse, UsersMeta, WatchIn, WatchOut,
)
from app.services.activity import ActivityStore
from app.services.browse import Deps, build_browse, build_detail, review_out, top_items, user_state
from app.services.catalog import Catalog
from app.services.clustering_report import build_clustering_report
from app.services.kmeans_walkthrough import build_walkthrough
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
    app.state.catalog = Catalog.build(df)
    app.state.clustering_report = None  # dihitung saat dashboard pertama kali dibuka
    app.state.activity = ActivityStore(settings.supabase_db_url)
    await app.state.activity.start()
    # Isi cache TMDB untuk film landing page di latar, supaya pengunjung pertama tidak menunggu ~2 detik.
    warm = asyncio.create_task(warm_showcase(app))
    yield
    warm.cancel()
    await app.state.tmdb.aclose()
    await app.state.history.aclose()
    app.state.activity.close()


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
    allow_origins=settings.frontend_origins,
    allow_origin_regex=settings.frontend_origin_regex,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["*"],
)
# Baris jelajah berisi ratusan film: JSON-nya dikompres (sekitar 5× lebih kecil).
app.add_middleware(GZipMiddleware, minimum_size=1000)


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
        activity_storage=request.app.state.activity.last_storage,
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

    recs = top_items(model, user_state(deps(request), user_id).scores, k)
    history = await request.app.state.history.top_rated(user_id, limit=10)

    tmdb = request.app.state.tmdb
    imdb = request.app.state.imdb_map
    rec_info = await tmdb.many([model.tmdb_map.get(i) for i, _ in recs], [imdb.get(i) for i, _ in recs])
    hist_info = await tmdb.many([model.tmdb_map.get(i) for i, _ in history], [imdb.get(i) for i, _ in history])

    return RecommendationResponse(
        user_id=user_id,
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


@app.get("/api/report/clustering")
async def clustering_report(request: Request, response: Response) -> dict[str, Any]:
    """Laporan ClusterCF / K-Means untuk halaman dashboard: ukuran cluster, metrik CV, tuning, profil cluster."""
    s = request.app.state
    if s.clustering_report is None:
        # Silhouette & SVD butuh ~1 detik: dihitung sekali di thread agar event loop tidak terblokir.
        report = await asyncio.to_thread(
            build_clustering_report, s.model, s.catalog, s.history.ratings, REPORTS_DIR
        )
        df = s.history.ratings
        # Perhitungan langkah demi langkah pada sampel kecil (algoritma yang sama, angka antara ditampilkan).
        report["walkthrough"] = (
            await asyncio.to_thread(build_walkthrough, df, s.catalog) if df is not None and len(df) else None
        )
        s.clustering_report = report
    # Jangan disimpan lama di browser: isi laporan bisa bertambah setelah backend diperbarui, dan respons lama
    # (tanpa bagian perhitungan) membuat dashboard menampilkan versi usang. Server sudah menyimpannya sendiri.
    response.headers["Cache-Control"] = "no-cache"
    return s.clustering_report


# ---------------------------------------------------------------- jelajah, detail film, tonton, review

UserId = Annotated[int, Path(gt=0, le=10_000_000)]
ItemId = Annotated[int, Path(gt=0, le=10_000_000)]
NO_STORE = "no-store"  # berisi riwayat tonton/review yang bisa berubah kapan saja


def deps(request: Request) -> Deps:
    s = request.app.state
    return Deps(model=get_model(request), catalog=s.catalog, tmdb=s.tmdb, activity=s.activity,
                ratings=s.history.ratings, imdb_map=s.imdb_map)


def known_user(request: Request, user_id: int) -> None:
    if not get_model(request).has_user(user_id):
        raise HTTPException(status_code=404, detail=f"User ID {user_id} tidak ada di dataset")


def known_movie(request: Request, item_id: int) -> None:
    if item_id not in request.app.state.catalog:
        raise HTTPException(status_code=404, detail=f"Film {item_id} tidak ditemukan")


@app.get("/api/users/{user_id}/browse", response_model=BrowseResponse)
async def browse(request: Request, response: Response, user_id: UserId) -> BrowseResponse:
    """Halaman setelah login: film utama + baris rekomendasi, riwayat, populer, rating tertinggi, per genre."""
    known_user(request, user_id)
    heroes, rows = await build_browse(deps(request), user_id)
    act: ActivityStore = request.app.state.activity
    response.headers["Cache-Control"] = NO_STORE
    return BrowseResponse(user_id=user_id, hero=heroes[0] if heroes else None, heroes=heroes, rows=rows, n_watched=len(act.watched(user_id)),
                          n_reviews=len(act.user_reviews(user_id)))


@app.get("/api/movies/{item_id}", response_model=MovieDetail)
async def movie_detail(
    request: Request, response: Response, item_id: ItemId,
    user_id: Annotated[int | None, Query(gt=0, le=10_000_000)] = None,
) -> MovieDetail:
    known_movie(request, item_id)
    if user_id is not None:
        known_user(request, user_id)
    response.headers["Cache-Control"] = NO_STORE
    return await build_detail(deps(request), item_id, user_id)


@app.post("/api/users/{user_id}/watched", response_model=WatchOut, status_code=201)
async def mark_watched(request: Request, user_id: UserId, body: WatchIn) -> WatchOut:
    """Tombol Tonton: tandai film sudah ditonton (tidak memutar video). Tidak wajib memberi rating."""
    known_user(request, user_id)
    known_movie(request, body.item_id)
    w, storage = await request.app.state.activity.watch(user_id, body.item_id)
    return WatchOut(item_id=body.item_id, watch_count=w.watch_count, last_watched_at=w.last_watched_at, storage=storage)


@app.put("/api/users/{user_id}/reviews/{item_id}", response_model=ReviewSaved)
async def save_review(request: Request, user_id: UserId, item_id: ItemId, body: ReviewIn) -> ReviewSaved:
    """Rating bintang dan/atau review teks, keduanya opsional (minimal salah satu)."""
    known_user(request, user_id)
    known_movie(request, item_id)
    text = (body.review or "").strip() or None
    rating = body.rating
    if rating is not None and round(rating * 2) != rating * 2:
        raise HTTPException(status_code=422, detail="Rating harus kelipatan 0,5 (0,5–5)")
    if rating is None and text is None:
        raise HTTPException(status_code=422, detail="Isi rating bintang atau review (salah satu cukup)")
    r, storage = await request.app.state.activity.save_review(user_id, item_id, rating, text)
    return ReviewSaved(item_id=item_id, review=review_out(r), storage=storage)


@app.delete("/api/users/{user_id}/reviews/{item_id}", response_model=ReviewSaved)
async def delete_review(request: Request, user_id: UserId, item_id: ItemId) -> ReviewSaved:
    known_user(request, user_id)
    known_movie(request, item_id)
    storage = await request.app.state.activity.delete_review(user_id, item_id)
    return ReviewSaved(item_id=item_id, review=None, storage=storage)
