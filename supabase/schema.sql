-- Layara: skema Supabase. Jalankan di Supabase Dashboard -> SQL Editor.
-- Isi data (dari folder backend/): `python -m app.recommender.export_supabase` lalu
-- `python -m app.recommender.import_supabase` (butuh SUPABASE_DB_URL di backend/.env; movies dulu,
-- baru ratings, jumlah baris dicocokkan dengan CSV).

create table if not exists public.movies (
  movie_id integer primary key,          -- movieId Kaggle
  imdb_id  text,
  tmdb_id  integer
);

create table if not exists public.ratings (
  user_id   integer not null check (user_id > 0),
  movie_id  integer not null references public.movies (movie_id) on delete cascade,
  rating    numeric(2, 1) not null check (rating >= 0.5 and rating <= 5.0),
  rated_at  bigint,                        -- unix timestamp dari dataset
  primary key (user_id, movie_id)
);

create index if not exists ratings_user_rating_idx on public.ratings (user_id, rating desc);

-- Project Supabase baru tidak lagi otomatis memberi hak baca tabel baru ke anon, sehingga REST API
-- membalas 401 "permission denied" walau policy sudah ada. Hanya SELECT yang diberikan.
grant usage on schema public to anon, authenticated;
grant select on public.movies, public.ratings to anon, authenticated;

-- Dataset bersifat publik, jadi boleh dibaca siapa pun (anon key).
-- Tidak ada policy insert/update/delete: penulisan hanya lewat dashboard / service role.
alter table public.movies  enable row level security;
alter table public.ratings enable row level security;

drop policy if exists "movies: baca publik" on public.movies;
create policy "movies: baca publik" on public.movies for select to anon, authenticated using (true);

drop policy if exists "ratings: baca publik" on public.ratings;
create policy "ratings: baca publik" on public.ratings for select to anon, authenticated using (true);
