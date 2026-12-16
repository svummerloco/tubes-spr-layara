# Dataset (tidak di-commit)

Folder ini di-ignore git kecuali README ini. Isi dari Kaggle **The Movies Dataset**
(rounakbanik/the-movies-dataset).

Dipakai oleh backend:

- `ratings_small.csv`: kolom `userId, movieId, rating, timestamp` (~100 ribu rating)
- `links_small.csv`: kolom `movieId, imdbId, tmdbId` (untuk ambil poster/judul dari TMDB)

File lain (`movies_metadata.csv`, `credits.csv`, `keywords.csv`) boleh ada di sini, tapi tidak dipakai.

Dataset lain dengan kolom yang sama bisa dipakai lewat flag (path relatif ke folder `backend/`):

```
python -m app.recommender.train --ratings ../datasets/ratings.csv --links ../datasets/links.csv
```
