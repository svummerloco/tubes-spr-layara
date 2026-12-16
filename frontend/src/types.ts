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
  cluster: number;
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

export interface MetricsReport {
  n_clusters: number;
  folds: number;
  k: number;
  threshold_relevan: number;
  ringkasan: Array<Record<string, string>>;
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
