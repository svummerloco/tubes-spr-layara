"""Endpoint jelajah, detail, tonton, dan review dengan model & katalog kecil (tanpa dataset/Supabase asli)."""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.recommender.model import ClusterCF
from app.services.activity import ActivityStore
from app.services.catalog import Catalog
from tests.test_model import synthetic_ratings


class FakeTmdb:
    configured = False

    async def many(self, tmdb_ids, imdb_ids=None):
        return [{"title": f"Film {t}", "poster_url": f"https://img/{t}.jpg", "backdrop_url": f"https://bg/{t}.jpg"} if t else {}
                for t in tmdb_ids]


class FakeHistory:
    def __init__(self, df):
        self.ratings = df


@pytest.fixture()
def client(tmp_path):
    df = synthetic_ratings()
    genres = ["Drama", "Komedi"]
    cat = Catalog.build(df, links=tmp_path / "none.csv", metadata=tmp_path / "none.csv")
    for m in cat.movies.values():
        m.tmdb_id = 1000 + m.item_id
        m.genres = [genres[m.item_id % 2]]
    cat = Catalog(cat.movies)
    app.state.model = ClusterCF(n_clusters=2).fit(df)
    app.state.catalog = cat
    app.state.tmdb = FakeTmdb()
    app.state.history = FakeHistory(df)
    app.state.activity = ActivityStore(None, tmp_path / "a.json")
    app.state.imdb_map = {}
    return TestClient(app)  # tanpa `with`: lifespan (model & dataset asli) tidak dijalankan


def test_browse_rows(client):
    r = client.get("/api/users/3/browse")
    assert r.status_code == 200
    d = r.json()
    keys = [row["key"] for row in d["rows"]]
    assert keys[:3] == ["rekomendasi", "populer", "rating-tertinggi"]
    assert d["hero"]["backdrop_url"].startswith("https://bg/")
    assert "cluster" not in r.text.lower()


def test_watch_then_browse_shows_history_and_hides_from_recs(client):
    rec = client.get("/api/users/3/browse").json()["rows"][0]["items"][0]["item_id"]
    r = client.post("/api/users/3/watched", json={"item_id": rec})
    assert r.status_code == 201 and r.json()["storage"] == "local"
    d = client.get("/api/users/3/browse").json()
    rows = {row["key"]: row for row in d["rows"]}
    assert rows["riwayat"]["items"][0]["item_id"] == rec
    assert rec not in [m["item_id"] for m in rows["rekomendasi"]["items"]]
    assert d["n_watched"] == 1 and d["n_reviews"] == 0  # menonton tidak wajib rating


def test_review_validation_and_detail(client):
    assert client.put("/api/users/3/reviews/5", json={}).status_code == 422
    assert client.put("/api/users/3/reviews/5", json={"rating": 4.2}).status_code == 422
    assert client.put("/api/users/3/reviews/5", json={"rating": 6}).status_code == 422
    assert client.put("/api/users/3/reviews/5", json={"review": "x" * 2001}).status_code == 422
    assert client.put("/api/users/3/reviews/5", json={"review": "  Seru  "}).json()["review"]["review"] == "Seru"
    client.put("/api/users/4/reviews/5", json={"rating": 3.5})
    d = client.get("/api/movies/5?user_id=3").json()
    assert d["me"]["review"]["review"] == "Seru" and d["me"]["watched"] is False
    assert [x["user_id"] for x in d["reviews"]] == [4]
    assert d["similar"] and all("Komedi" in m["genres"] for m in d["similar"])
    assert client.delete("/api/users/3/reviews/5").json()["review"] is None
    assert client.get("/api/movies/5?user_id=3").json()["me"]["review"] is None


def test_unknown_user_or_movie(client):
    assert client.post("/api/users/999/watched", json={"item_id": 5}).status_code == 404
    assert client.post("/api/users/3/watched", json={"item_id": 99999}).status_code == 404
    assert client.get("/api/movies/99999").status_code == 404
