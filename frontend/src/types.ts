export interface Movie {
  item_id: number;
  tmdb_id: number | null;
  title: string | null;
  poster_url: string | null;
  release_year: string | null;
  overview: string | null;
}

export interface RecommendedMovie extends Movie {
  rank: number;
  predicted_rating: number;
}

export interface RatedMovie extends Movie {
  rating: number;
}

export interface RecommendationResponse {
  user_id: number;
  k: number;
  history: RatedMovie[];
  history_source: "supabase" | "csv";
  items: RecommendedMovie[];
}

export interface UsersMeta {
  n_users: number;
  min_user_id: number;
  max_user_id: number;
  sample_user_ids: number[];
}

export interface ShowcaseMovie extends Movie {
  n_ratings: number;
  avg_rating: number;
}

export interface ShowcaseResponse {
  most_watched: ShowcaseMovie[];
  top_rated: ShowcaseMovie[];
  n_ratings: number;
  n_users: number;
  n_movies: number;
}

export interface MovieCard {
  item_id: number;
  title: string | null;
  poster_url: string | null;
  release_year: string | null;
  genres: string[];
  avg_rating: number | null;
  n_ratings: number;
  /** Prediksi rating untuk user ini; null kalau sudah ditonton/dirating. */
  match: number | null;
  watched: boolean;
  my_rating: number | null;
}

export interface HeroMovie extends MovieCard {
  backdrop_url: string | null;
  overview: string | null;
  runtime: number | null;
}

export interface BrowseRow {
  key: string;
  title: string;
  items: MovieCard[];
}

export interface BrowseResponse {
  user_id: number;
  hero: HeroMovie | null;
  rows: BrowseRow[];
  n_watched: number;
  n_reviews: number;
}

export interface Review {
  user_id: number;
  rating: number | null;
  review: string | null;
  created_at: string;
  updated_at: string;
}

export interface MovieDetail extends HeroMovie {
  me: { watched: boolean; watch_count: number; last_watched_at: string | null; review: Review | null } | null;
  reviews: Review[];
  similar: MovieCard[];
}

export type Storage = "supabase" | "local";

export interface WatchOut {
  item_id: number;
  watch_count: number;
  last_watched_at: string;
  storage: Storage;
}

export interface ReviewSaved {
  item_id: number;
  review: Review | null;
  storage: Storage;
}
