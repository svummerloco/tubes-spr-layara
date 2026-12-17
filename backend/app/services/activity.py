"""Riwayat tonton dan review pengguna.

Sumber utama: tabel Supabase `watch_history` dan `reviews`, ditulis lewat koneksi Postgres milik backend
(SUPABASE_DB_URL). Tabel itu tidak bisa diakses REST API publik (RLS tanpa policy, hak anon dicabut).

Semua data juga dicerminkan di memori dan di file JSON lokal:
- baca selalu dari memori (cepat, tanpa round-trip ke Supabase);
- tulis ke file lokal dulu, lalu ke Supabase; kalau Supabase gagal, entri ditandai `pending` dan dikirim
  ulang saat koneksi pulih (flush di setiap tulis berikutnya dan saat server start).
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
import threading
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.config import BASE_DIR

log = logging.getLogger(__name__)

LOCAL_FILE = BASE_DIR / "data" / "activity" / "activity.json"
RETRY_AFTER = 30.0


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


@dataclass
class Watch:
    user_id: int
    movie_id: int
    first_watched_at: str
    last_watched_at: str
    watch_count: int = 1
    pending: bool = False


@dataclass
class Review:
    user_id: int
    movie_id: int
    rating: float | None
    review: str | None
    created_at: str
    updated_at: str
    pending: bool = False
    deleted: bool = False  # penghapusan yang belum terkirim ke Supabase


class ActivityStore:
    def __init__(self, db_url: str | None, local_file: Path | None = LOCAL_FILE, connect_timeout: int = 5) -> None:
        self._db_url = db_url
        self._local_file = local_file
        self._timeout = connect_timeout
        self._conn: Any = None
        self._lock = threading.Lock()  # satu koneksi psycopg dipakai bergantian (dipanggil dari thread pool)
        self._file_lock = threading.Lock()  # terpisah: simpan lokal tidak boleh menunggu Supabase yang lambat
        self.watches: dict[tuple[int, int], Watch] = {}
        self.reviews: dict[tuple[int, int], Review] = {}
        self.last_storage = "local"
        self._down_until = 0.0  # setelah gagal, jangan coba lagi selama RETRY_AFTER detik (tulis tetap cepat)
        self._load_local()

    @property
    def configured(self) -> bool:
        return bool(self._db_url)

    # ------------------------------------------------------------------ baca
    def watched(self, user_id: int) -> list[Watch]:
        """Film yang sudah ditonton user, terbaru dulu."""
        items = [w for (u, _), w in self.watches.items() if u == user_id]
        return sorted(items, key=lambda w: w.last_watched_at, reverse=True)

    def user_reviews(self, user_id: int) -> dict[int, Review]:
        return {m: r for (u, m), r in self.reviews.items() if u == user_id and not r.deleted}

    def movie_reviews(self, movie_id: int, limit: int = 20) -> list[Review]:
        items = [r for (_, m), r in self.reviews.items() if m == movie_id and not r.deleted]
        return sorted(items, key=lambda r: r.updated_at, reverse=True)[:limit]

    def get_watch(self, user_id: int, movie_id: int) -> Watch | None:
        return self.watches.get((user_id, movie_id))

    def get_review(self, user_id: int, movie_id: int) -> Review | None:
        r = self.reviews.get((user_id, movie_id))
        return None if r is None or r.deleted else r

    # ------------------------------------------------------------------ tulis
    async def watch(self, user_id: int, movie_id: int) -> tuple[Watch, str]:
        ts = now_iso()
        w = self.watches.get((user_id, movie_id))
        if w:
            w.last_watched_at, w.watch_count = ts, w.watch_count + 1
        else:
            w = Watch(user_id, movie_id, ts, ts)
            self.watches[(user_id, movie_id)] = w
        w.pending = True
        return w, await self._persist()

    async def save_review(self, user_id: int, movie_id: int, rating: float | None, text: str | None) -> tuple[Review, str]:
        ts = now_iso()
        old = self.reviews.get((user_id, movie_id))
        created = old.created_at if old and not old.deleted else ts
        r = Review(user_id, movie_id, rating, text, created, ts, pending=True)
        self.reviews[(user_id, movie_id)] = r
        return r, await self._persist()

    async def delete_review(self, user_id: int, movie_id: int) -> str:
        r = self.reviews.get((user_id, movie_id))
        if r is None:
            return self.last_storage
        r.deleted, r.pending, r.updated_at = True, True, now_iso()
        return await self._persist()

    async def _persist(self) -> str:
        """Simpan ke file lokal, lalu coba kirim semua entri pending ke Supabase."""
        await asyncio.to_thread(self._save_local)
        ok = await asyncio.to_thread(self._flush) if self._db_url else False
        if ok:
            await asyncio.to_thread(self._save_local)
        self.last_storage = "supabase" if ok else "local"
        return self.last_storage

    # ------------------------------------------------------------------ Supabase
    async def start(self) -> None:
        """Saat server start: kirim entri pending, lalu muat semua aktivitas dari Supabase ke memori."""
        if not self._db_url:
            return
        ok = await asyncio.to_thread(self._flush)
        if ok:
            ok = await asyncio.to_thread(self._pull)
        if ok:
            await asyncio.to_thread(self._save_local)
        self.last_storage = "supabase" if ok else "local"
        log.info("Aktivitas: %d tontonan, %d review (sumber: %s)", len(self.watches), len(self.reviews), self.last_storage)

    def _connect(self):
        import psycopg

        if self._conn is None or self._conn.closed:
            self._conn = psycopg.connect(
                self._db_url, connect_timeout=self._timeout, autocommit=True, prepare_threshold=None,
                options="-c statement_timeout=8000",
            )
        return self._conn

    def _run(self, fn) -> bool:
        """Jalankan fn(conn). Sekali coba ulang dengan koneksi baru kalau koneksi lama putus."""
        import psycopg

        if time.monotonic() < self._down_until:
            return False
        with self._lock:
            for attempt in (1, 2):
                try:
                    fn(self._connect())
                    return True
                except psycopg.OperationalError as e:
                    self._close()
                    if attempt == 2:
                        self._down_until = time.monotonic() + RETRY_AFTER
                        log.warning("Supabase tidak bisa dihubungi (%s), aktivitas disimpan lokal", type(e).__name__)
                except psycopg.Error as e:
                    # Jangan cetak pesan lengkap: bisa memuat connection string.
                    log.warning("Query Supabase gagal (%s)", type(e).__name__)
                    self._close()
                    self._down_until = time.monotonic() + RETRY_AFTER
                    return False
        return False

    def _close(self) -> None:
        try:
            if self._conn is not None:
                self._conn.close()
        except Exception:
            pass
        self._conn = None

    def _flush(self) -> bool:
        # Salinan: entri yang berubah lagi selama pengiriman tetap pending dan ikut flush berikutnya.
        watches = [Watch(**asdict(w)) for w in list(self.watches.values()) if w.pending]
        reviews = [Review(**asdict(r)) for r in list(self.reviews.values()) if r.pending]
        if not watches and not reviews:
            return self._run(lambda c: c.execute("select 1"))

        def go(conn) -> None:
            with conn.transaction():
                for w in watches:
                    conn.execute(
                        """insert into public.watch_history (user_id, movie_id, first_watched_at, last_watched_at, watch_count)
                           values (%s, %s, %s, %s, %s)
                           on conflict (user_id, movie_id) do update set
                             last_watched_at = greatest(watch_history.last_watched_at, excluded.last_watched_at),
                             watch_count = greatest(watch_history.watch_count, excluded.watch_count)""",
                        (w.user_id, w.movie_id, w.first_watched_at, w.last_watched_at, w.watch_count),
                    )
                for r in reviews:
                    if r.deleted:
                        conn.execute("delete from public.reviews where user_id = %s and movie_id = %s", (r.user_id, r.movie_id))
                    else:
                        conn.execute(
                            """insert into public.reviews (user_id, movie_id, rating, review, created_at, updated_at)
                               values (%s, %s, %s, %s, %s, %s)
                               on conflict (user_id, movie_id) do update set
                                 rating = excluded.rating, review = excluded.review, updated_at = excluded.updated_at""",
                            (r.user_id, r.movie_id, r.rating, r.review, r.created_at, r.updated_at),
                        )

        ok = self._run(go)
        if ok:
            for w in watches:
                cur = self.watches.get((w.user_id, w.movie_id))
                if cur and cur.watch_count == w.watch_count:
                    cur.pending = False
            for r in reviews:
                cur = self.reviews.get((r.user_id, r.movie_id))
                if cur and cur.updated_at == r.updated_at and cur.deleted == r.deleted:
                    if r.deleted:
                        self.reviews.pop((r.user_id, r.movie_id), None)
                    else:
                        cur.pending = False
        return ok

    def _pull(self) -> bool:
        rows: dict[str, list] = {}

        def go(conn) -> None:
            rows["w"] = conn.execute(
                "select user_id, movie_id, first_watched_at, last_watched_at, watch_count from public.watch_history"
            ).fetchall()
            rows["r"] = conn.execute(
                "select user_id, movie_id, rating, review, created_at, updated_at from public.reviews"
            ).fetchall()

        if not self._run(go):
            return False
        iso = lambda d: d.astimezone(timezone.utc).isoformat(timespec="seconds")  # noqa: E731
        for u, m, f, last, n in rows["w"]:
            if not (local := self.watches.get((u, m))) or not local.pending:
                self.watches[(u, m)] = Watch(u, m, iso(f), iso(last), n)
        for u, m, rating, text, c, up in rows["r"]:
            if not (local := self.reviews.get((u, m))) or not local.pending:
                self.reviews[(u, m)] = Review(u, m, float(rating) if rating is not None else None, text, iso(c), iso(up))
        return True

    # ------------------------------------------------------------------ file lokal
    def _load_local(self) -> None:
        if not self._local_file or not self._local_file.exists():
            return
        try:
            raw = json.loads(self._local_file.read_text(encoding="utf-8"))
            for w in raw.get("watches", []):
                self.watches[(w["user_id"], w["movie_id"])] = Watch(**w)
            for r in raw.get("reviews", []):
                self.reviews[(r["user_id"], r["movie_id"])] = Review(**r)
        except (ValueError, OSError, TypeError, KeyError) as e:
            log.warning("File aktivitas lokal tidak bisa dibaca (%s)", type(e).__name__)

    def _save_local(self) -> None:
        if not self._local_file:
            return
        with self._file_lock:
            data = {
                "watches": [asdict(w) for w in list(self.watches.values())],
                "reviews": [asdict(r) for r in list(self.reviews.values())],
            }
            self._local_file.parent.mkdir(parents=True, exist_ok=True)
            tmp = self._local_file.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            os.replace(tmp, self._local_file)

    def close(self) -> None:
        with self._lock:
            self._close()
