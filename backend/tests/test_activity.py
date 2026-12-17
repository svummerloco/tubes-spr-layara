"""Riwayat tonton & review: Supabase via backend, cadangan file lokal kalau Supabase gagal."""

import asyncio

from app.services.activity import ActivityStore

# Port 1 di localhost: koneksi langsung ditolak, mensimulasikan Supabase mati tanpa menunggu lama.
DEAD_DB = "postgresql://u:p@127.0.0.1:1/db"


def test_local_only_when_db_not_configured(tmp_path):
    store = ActivityStore(None, tmp_path / "a.json")
    w, storage = asyncio.run(store.watch(7, 10))
    assert storage == "local" and w.watch_count == 1 and w.pending
    w, _ = asyncio.run(store.watch(7, 10))
    assert w.watch_count == 2
    assert [x.movie_id for x in store.watched(7)] == [10]


def test_falls_back_to_local_file_when_db_down_and_survives_restart(tmp_path):
    path = tmp_path / "a.json"
    store = ActivityStore(DEAD_DB, path, connect_timeout=1)
    _, storage = asyncio.run(store.save_review(7, 10, 4.5, "Bagus"))
    assert storage == "local"
    _, storage = asyncio.run(store.watch(7, 20))  # dalam masa tunggu: tidak mencoba DB lagi, tetap cepat
    assert storage == "local"

    again = ActivityStore(None, path)  # server restart: data lokal dimuat lagi, masih menunggu dikirim
    r = again.get_review(7, 10)
    assert r is not None and r.rating == 4.5 and r.review == "Bagus" and r.pending
    assert again.get_watch(7, 20).pending


def test_review_optional_parts_and_delete(tmp_path):
    store = ActivityStore(None, tmp_path / "a.json")
    asyncio.run(store.save_review(7, 10, None, "Tanpa bintang"))
    asyncio.run(store.save_review(8, 10, 3.0, None))
    assert {r.user_id for r in store.movie_reviews(10)} == {7, 8}
    asyncio.run(store.delete_review(7, 10))
    assert store.get_review(7, 10) is None
    assert [r.user_id for r in store.movie_reviews(10)] == [8]


def test_watch_does_not_create_review(tmp_path):
    store = ActivityStore(None, tmp_path / "a.json")
    asyncio.run(store.watch(7, 10))
    assert store.get_review(7, 10) is None and store.user_reviews(7) == {}
