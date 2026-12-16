"""Daftar film landing page: paling banyak dirating dan paling disukai (rata-rata Bayesian)."""

import pandas as pd

from app.services.showcase import compute_showcase


def ratings() -> pd.DataFrame:
    rows = []
    # item 1: ditonton semua 10 user, rata-rata 3,0
    rows += [(u, 1, 3.0) for u in range(1, 11)]
    # item 2: 8 user, rata-rata 4,5
    rows += [(u, 2, 4.5) for u in range(1, 9)]
    # item 3: hanya 1 user, rating 5,0 (tidak boleh jadi "paling disukai" karena sampelnya kecil)
    rows += [(1, 3, 5.0)]
    # item 4: 6 user, rata-rata 2,0
    rows += [(u, 4, 2.0) for u in range(1, 7)]
    return pd.DataFrame(rows, columns=["user_id", "item_id", "rating"])


def test_most_watched_sorted_by_count() -> None:
    s = compute_showcase(ratings(), n=3)
    assert [m.item_id for m in s.most_watched] == [1, 2, 4]
    assert s.most_watched[0].n_ratings == 10
    assert s.most_watched[0].avg_rating == 3.0


def test_top_rated_ignores_tiny_samples() -> None:
    # Rata-rata mentah: item 3 (5,0 dari 1 rating) > item 2 (4,5 dari 8). Bayesian membaliknya.
    s = compute_showcase(ratings(), n=4)
    order = [m.item_id for m in s.top_rated]
    assert order[0] == 2
    assert order.index(3) > order.index(2)


def test_stats() -> None:
    s = compute_showcase(ratings(), n=3)
    assert (s.n_ratings, s.n_users, s.n_movies) == (25, 10, 4)
