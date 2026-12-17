"""Rekomendasi ikut memperhitungkan riwayat tonton dan rating yang diberikan di aplikasi."""

import numpy as np

from app.recommender.model import ClusterCF
from app.services.personal import dataset_ratings, top_items, user_scores
from tests.test_model import synthetic_ratings


def setup():
    df = synthetic_ratings()
    return df, ClusterCF(n_clusters=2).fit(df)


def test_no_activity_matches_model():
    df, model = setup()
    scores = user_scores(model, 3, dataset_ratings(df, 3), {}, set())
    _, expected = model.recommend_for_user(3, 5)
    assert top_items(model, scores, 5) == expected


def test_watched_movies_are_not_recommended_again():
    df, model = setup()
    base = dataset_ratings(df, 3)
    first = top_items(model, user_scores(model, 3, base, {}, set()), 1)[0][0]
    scores = user_scores(model, 3, base, {}, {first})
    assert first not in [i for i, _ in top_items(model, scores, 20)]


def test_app_ratings_can_move_user_to_other_taste():
    df, model = setup()
    base = dataset_ratings(df, 3)  # user 3 suka item 1–10
    # Di aplikasi user memberi bintang 5 ke semua item 11–20 dan bintang 0,5 ke item 1–10.
    flip = {i: 5.0 for i in range(11, 21)} | {i: 0.5 for i in range(1, 11)}
    scores = user_scores(model, 3, base, flip, set())
    assert np.all(np.isneginf(scores))  # semua item sudah dirating: tidak ada yang direkomendasikan ulang
    flip_partial = {i: 5.0 for i in range(11, 16)} | {i: 0.5 for i in range(1, 11)}
    recs = [i for i, _ in top_items(model, user_scores(model, 3, base, flip_partial, set()), 3)]
    assert recs and all(16 <= i <= 20 or i not in base for i in recs)
