"""Isi halaman jelajah (baris-baris poster) dan detail satu film."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from app.recommender.model import ClusterCF
from app.schemas import BrowseRow, HeroMovie, MovieCard, MovieDetail, MyActivity, ReviewOut
from app.services.activity import ActivityStore, Review
from app.services.catalog import Catalog
from app.services.personal import dataset_ratings, top_items, user_scores
from app.services.tmdb import TmdbClient

ROW_SIZE = 20
N_GENRE_ROWS = 6
MIN_GENRE_RATINGS = 3
SKIP_GENRES = {"Film asing", "Film TV"}  # film yang baru dinilai 1–2 orang tidak ikut baris genre


@dataclass
class Deps:
    model: ClusterCF
    catalog: Catalog
    tmdb: TmdbClient
    activity: ActivityStore
    ratings: pd.DataFrame | None
    imdb_map: dict[int, str]


@dataclass
class UserState:
    scores: np.ndarray
    base: dict[int, float]
    my_ratings: dict[int, float]
    watched_ids: set[int]


def user_state(d: Deps, user_id: int) -> UserState:
    base = dataset_ratings(d.ratings, user_id)
    mine = {m: r.rating for m, r in d.activity.user_reviews(user_id).items() if r.rating is not None}
    watched = {w.movie_id for w in d.activity.watched(user_id)}
    return UserState(user_scores(d.model, user_id, base, mine, watched), base, mine, watched)


def score_of(d: Deps, st: UserState | None, item_id: int) -> float | None:
    if st is None:
        return None
    i = d.model._item_index.get(item_id)
    if i is None:
        return None
    s = float(st.scores[i])
    return round(s, 2) if np.isfinite(s) else None  # -inf = sudah ditonton/dirating


async def enrich(d: Deps, ids: list[int]) -> dict[int, dict]:
    uniq = list(dict.fromkeys(ids))
    tmdb_ids = [d.catalog.get(i).tmdb_id if d.catalog.get(i) else None for i in uniq]
    info = await d.tmdb.many(tmdb_ids, [d.imdb_map.get(i) for i in uniq])
    return dict(zip(uniq, info))


def card(d: Deps, item_id: int, info: dict, st: UserState | None, cls=MovieCard, **extra) -> MovieCard:
    m = d.catalog.get(item_id)
    return cls(
        item_id=item_id,
        title=info.get("title") or (m.title if m else None),
        poster_url=info.get("poster_url"),
        release_year=info.get("release_year") or (m.release_year if m else None),
        genres=m.genres[:3] if m else [],
        avg_rating=m.avg_rating if m else None,
        n_ratings=m.n_ratings if m else 0,
        match=score_of(d, st, item_id),
        watched=st is not None and item_id in st.watched_ids,
        my_rating=st.my_ratings.get(item_id) if st else None,
        **extra,
    )


def hero_extra(d: Deps, item_id: int, info: dict) -> dict:
    m = d.catalog.get(item_id)
    return {
        "backdrop_url": info.get("backdrop_url"),
        "overview": info.get("overview") or (m.overview if m else None),
        "runtime": m.runtime if m else None,
    }


def genre_affinity(d: Deps, st: UserState) -> list[str]:
    """Genre diurutkan dari yang paling disukai user (selisih rating dari rata-ratanya, dengan shrinkage)."""
    ratings = {**st.base, **st.my_ratings}
    mean = float(np.mean(list(ratings.values()))) if ratings else d.model.global_mean
    for m in st.watched_ids:
        ratings.setdefault(m, mean + 0.5)
    total: dict[str, float] = {}
    count: dict[str, int] = {}
    for item_id, r in ratings.items():
        m = d.catalog.get(item_id)
        for g in (m.genres if m else []):
            total[g] = total.get(g, 0.0) + (r - mean)
            count[g] = count.get(g, 0) + 1
    big = [g for g, ids in d.catalog.by_genre.items() if len(ids) >= 150 and g not in SKIP_GENRES]
    # Shrinkage 8: genre yang baru 1–2 kali ditonton tidak langsung ke atas. Genre yang sering ditonton
    # sedikit diunggulkan; genre yang belum pernah ditonton tetap ikut (skor 0) supaya baris tidak habis.
    def key(g: str) -> float:
        n = count.get(g, 0)
        return total.get(g, 0.0) / (n + 8) + 0.05 * np.log1p(n)
    return sorted(big, key=key, reverse=True)


async def build_browse(d: Deps, user_id: int, n_heroes: int = 3) -> tuple[list[HeroMovie], list[BrowseRow]]:
    st = user_state(d, user_id)
    plan: list[tuple[str, str, list[int]]] = []

    recs = [i for i, _ in top_items(d.model, st.scores, ROW_SIZE)]
    plan.append(("rekomendasi", "Rekomendasi untukmu", recs))

    watched = d.activity.watched(user_id)
    last = next((w for w in watched if d.catalog.get(w.movie_id) and d.catalog.get(w.movie_id).genres), None)
    if last is not None:
        lm = d.catalog.get(last.movie_id)
        similar = {i for g in lm.genres for i in d.catalog.by_genre.get(g, [])} - set(recs[:10])
        because = [i for i, _ in top_items(d.model, st.scores, ROW_SIZE, allowed=similar)]
        if because:
            plan.append(("karena", f"Karena kamu menonton {lm.title or 'film terakhirmu'}", because))
    if watched:
        plan.append(("riwayat", "Riwayat tontonanmu", [w.movie_id for w in watched[:ROW_SIZE]]))

    plan.append(("populer", "Populer di Layara", d.catalog.by_count[:ROW_SIZE]))
    plan.append(("rating-tertinggi", "Rating tertinggi", d.catalog.by_bayes[:ROW_SIZE]))

    used = set(recs[:10])
    for g in genre_affinity(d, st)[:N_GENRE_ROWS]:
        allowed = {i for i in d.catalog.by_genre[g] if d.catalog.get(i).n_ratings >= MIN_GENRE_RATINGS} - used
        items = [i for i, _ in top_items(d.model, st.scores, ROW_SIZE, allowed=allowed)]
        if len(items) >= 6:
            used.update(items)
            plan.append((f"genre-{g.lower().replace(' ', '-')}", g, items))

    all_ids = [i for _, _, ids in plan for i in ids]
    info = await enrich(d, all_ids)
    rows = [BrowseRow(key=k, title=t, items=[card(d, i, info.get(i, {}), st) for i in ids]) for k, t, ids in plan]

    # Billboard bergilir: rekomendasi teratas yang punya gambar latar (backdrop), maksimal n_heroes film.
    picks = [i for i in recs[:12] if info.get(i, {}).get("backdrop_url")][:n_heroes]
    if not picks and recs:
        picks = [recs[0]]
    heroes = [card(d, i, info.get(i, {}), st, HeroMovie, **hero_extra(d, i, info.get(i, {}))) for i in picks]
    return heroes, rows


def review_out(r: Review) -> ReviewOut:
    return ReviewOut(user_id=r.user_id, rating=r.rating, review=r.review, created_at=r.created_at, updated_at=r.updated_at)


async def build_detail(d: Deps, item_id: int, user_id: int | None) -> MovieDetail:
    m = d.catalog.get(item_id)
    st = user_state(d, user_id) if user_id is not None else None
    tmdb_info = (await enrich(d, [item_id]))[item_id]

    # Film serupa: paling banyak genre yang sama, lalu prediksi untuk user (atau rata-rata Bayesian).
    genres = set(m.genres) if m else set()
    cands = {i for g in genres for i in d.catalog.by_genre.get(g, [])} - {item_id}
    def rank(i: int) -> tuple[int, float]:
        c = d.catalog.get(i)
        shared = len(genres & set(c.genres))
        s = score_of(d, st, i) if st else None
        return shared, (s if s is not None else c.bayes) if c.n_ratings >= MIN_GENRE_RATINGS else 0.0
    similar_ids = sorted(cands, key=rank, reverse=True)[:12]
    sim_info = await enrich(d, similar_ids)

    me = None
    if user_id is not None:
        w = d.activity.get_watch(user_id, item_id)
        r = d.activity.get_review(user_id, item_id)
        me = MyActivity(
            watched=w is not None,
            watch_count=w.watch_count if w else 0,
            last_watched_at=w.last_watched_at if w else None,
            review=review_out(r) if r else None,
        )
    reviews = [review_out(r) for r in d.activity.movie_reviews(item_id) if r.user_id != user_id]

    base = card(d, item_id, tmdb_info, st)
    return MovieDetail(
        **base.model_dump(exclude={"genres"}),
        genres=m.genres if m else [],
        **hero_extra(d, item_id, tmdb_info),
        me=me,
        reviews=reviews,
        similar=[card(d, i, sim_info.get(i, {}), st) for i in similar_ids],
    )
