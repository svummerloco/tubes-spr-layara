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
  heroes: HeroMovie[];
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

/* ---------- Laporan clustering (/api/report/clustering) ---------- */

export type MetricKey = "RMSE" | "MAE" | "Precision@10" | "Recall@10" | "NDCG@10";
export interface MeanStd {
  mean: number;
  std: number;
}
export type ReportSummaryRow = { model: string } & Record<MetricKey, MeanStd | null>;
export type ReportFoldRow = { fold: number; n_clusters: number; model: string } & Record<MetricKey, number | null>;
export type ReportTuningRow = { n_clusters: number } & Record<MetricKey, number>;

export interface ClusterInfo {
  id: number;
  n_users: number;
  share?: number;
  avg_user_mean?: number | null;
  median_ratings_per_user?: number | null;
  total_ratings?: number;
  top_genres?: Array<{ genre: string; share: number; lift: number }>;
  top_films?: Array<{ item_id: number; title: string; year: string | null; deviation: number; raters: number }>;
}

export interface ClusteringReport {
  config: { n_clusters: number | null; folds: number | null; k: number | null; threshold_relevan: number | null };
  dataset: {
    jumlah_rating: number;
    jumlah_user: number;
    jumlah_item: number;
    sparsity_persen: number;
    rating_rata2: number;
    rating_per_user_min_median_max: [number, number, number];
    distribusi_rating: Record<string, number>;
  } | null;
  summary: ReportSummaryRow[];
  per_fold: ReportFoldRow[];
  tuning: ReportTuningRow[];
  model_loaded: boolean;
  inertia: number | null;
  silhouette: number | null;
  clusters: ClusterInfo[];
  walkthrough?: KMeansWalkthrough | null;
  /** [x, y, cluster, user_id] */
  projection: { explained_variance: [number, number]; points: Array<[number, number, number, number]> } | null;
}

type Cell = number | null;

export interface KMeansIteration {
  iteration: number;
  centroids_in: number[][];
  distances: number[][];
  assign: number[];
  /** Jumlah user yang pindah cluster dibanding iterasi sebelumnya (null di iterasi pertama). */
  changed: number | null;
  sizes: number[];
  inertia: number;
  centroids_out: number[][];
}

export interface KMeansWalkthrough {
  sources: {
    ratings: string;
    ratings_raw: string;
    ratings_columns: { user: string; film: string; rating: string };
    titles: string;
    code: string;
    model_code: string;
  };
  params: {
    n_users: number;
    n_items: number;
    k: number;
    shrinkage: number;
    seed: number;
    max_iter: number;
    converged: boolean;
    n_iterations: number;
  };
  films: Array<{ item_id: number; title: string; year: string | null }>;
  users: number[];
  ratings: Cell[][];
  test: Array<{ user_id: number; item_index: number; rating: number }>;
  user_mean: number[];
  counts: number[];
  centered: number[][];
  norms: number[];
  normalized: number[][];
  init_rows: number[];
  iterations: KMeansIteration[];
  final_assign: number[];
  dev_sum: number[][];
  dev_count: number[][];
  deviation: number[][];
  global_mean: number;
  predictions: Array<{
    user_id: number;
    item_index: number;
    actual: number;
    user_mean: number;
    cluster: number;
    deviation: number;
    pred_clustercf: number;
    pred_user_mean: number;
    pred_global: number;
  }>;
  metrics: Record<"ClusterCF" | "User Mean" | "Global Mean", { RMSE: number; MAE: number }>;
}
