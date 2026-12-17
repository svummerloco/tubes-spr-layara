-- Layara: riwayat tonton dan review pengguna (sudah diterapkan ke project lewat Supabase MCP,
-- migrasi "watch_history_and_reviews"). Jalankan setelah schema.sql (butuh tabel public.movies).
--
-- Penulisan hanya lewat backend (koneksi Postgres SUPABASE_DB_URL). RLS aktif tanpa policy dan hak
-- anon/authenticated dicabut, jadi REST API publik (anon key) tidak bisa membaca maupun menulis.

create table if not exists public.watch_history (
  user_id          integer     not null check (user_id > 0),
  movie_id         integer     not null references public.movies (movie_id) on delete cascade,
  first_watched_at timestamptz not null default now(),
  last_watched_at  timestamptz not null default now(),
  watch_count      integer     not null default 1 check (watch_count > 0),
  primary key (user_id, movie_id)
);
create index if not exists watch_history_user_recent_idx on public.watch_history (user_id, last_watched_at desc);

create table if not exists public.reviews (
  user_id    integer     not null check (user_id > 0),
  movie_id   integer     not null references public.movies (movie_id) on delete cascade,
  rating     numeric(2, 1) check (rating is null or (rating between 0.5 and 5.0 and rating * 2 = floor(rating * 2))),
  review     text check (review is null or char_length(review) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, movie_id),
  constraint reviews_rating_or_text check (rating is not null or review is not null)
);
create index if not exists reviews_movie_recent_idx on public.reviews (movie_id, updated_at desc);

alter table public.watch_history enable row level security;
alter table public.reviews enable row level security;
revoke all on public.watch_history, public.reviews from anon, authenticated;
