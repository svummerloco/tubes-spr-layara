"""Tes cleaning dengan data yang sengaja dirusak (dataset asli hampir bersih)."""

import pandas as pd

from app.recommender.clean import Cleaner, clean_links, clean_ratings, cross_check


class SilentLog:
    def step(self, *args, **kwargs) -> None:
        pass


def frame(rows: list[list[str]], cols: list[str]) -> pd.DataFrame:
    return pd.DataFrame(rows, columns=cols, dtype=str)


def test_cleaning_drops_each_kind_of_broken_row() -> None:
    ratings = frame([
        ["1", "10", "4.0", "100"],   # valid
        ["1", "10", "4.0", "100"],   # duplikat persis
        ["1", "11", "3.0", "100"],   # pasangan user-film sama, timestamp lama
        ["1", "11", "5.0", "200"],   #   -> yang ini dipakai
        ["", "10", "4.0", "100"],    # userId kosong
        ["2", "abc", "4.0", "100"],  # movieId bukan angka
        ["-3", "10", "4.0", "100"],  # userId negatif
        ["2", "10.5", "4.0", "100"], # movieId bukan bilangan bulat
        ["2", "10", "5.5", "100"],   # rating di atas 5
        ["2", "10", "3.3", "100"],   # rating bukan kelipatan 0.5
        ["2", "10", "4.0", "-1"],    # timestamp negatif
        ["2", "99", "4.0", "100"],   # movieId tidak ada di links
        ["2", "10", "2.5", "300"],   # valid
    ], ["userId", "movieId", "rating", "timestamp"])
    links = frame([
        ["10", "0114709", "862"],
        ["10", "0114709", "862"],    # movieId duplikat
        ["11", "0113497", ""],       # tmdbId kosong -> dikosongkan, tidak dibuang
        ["x", "1", "1"],             # movieId rusak
        ["12", "0000001", "5"],      # film tanpa rating
    ], ["movieId", "imdbId", "tmdbId"])

    c = Cleaner(SilentLog())  # type: ignore[arg-type]
    r = clean_ratings(ratings, c)
    l = clean_links(links, c)
    r, l = cross_check(r, l, c)

    assert sorted(zip(r["userId"], r["movieId"], r["rating"])) == [(1, 10, 4.0), (1, 11, 5.0), (2, 10, 2.5)]
    assert list(l["movieId"]) == [10, 11]
    assert l.loc[l["movieId"] == 11, "tmdbId"].isna().all()
    assert sum(s["dibuang"] for s in c.steps) == (13 - 3) + (5 - 2)
    assert {"baris_sebelum", "dibuang", "baris_sesudah"} <= set(c.steps[0])
