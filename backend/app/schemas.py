from pydantic import BaseModel, Field


class Movie(BaseModel):
    item_id: int = Field(description="movieId di dataset Kaggle")
    tmdb_id: int | None = None
    title: str | None = None
    poster_url: str | None = None
    release_year: str | None = None
    overview: str | None = None


class RecommendedMovie(Movie):
    rank: int
    predicted_rating: float = Field(description="Prediksi rating 0.5–5")


class RatedMovie(Movie):
    rating: float


class ShowcaseMovie(Movie):
    n_ratings: int = Field(description="Jumlah rating di dataset")
    avg_rating: float = Field(description="Rata-rata rating 0.5–5")


class ShowcaseResponse(BaseModel):
    most_watched: list[ShowcaseMovie] = Field(description="Film dengan rating terbanyak")
    top_rated: list[ShowcaseMovie] = Field(description="Rata-rata Bayesian tertinggi")
    n_ratings: int
    n_users: int
    n_movies: int


class RecommendationResponse(BaseModel):
    user_id: int
    k: int
    history: list[RatedMovie] = Field(description="Film dengan rating tertinggi dari user ini")
    history_source: str = Field(description="'supabase' atau 'csv'")
    items: list[RecommendedMovie]


class UsersMeta(BaseModel):
    n_users: int
    min_user_id: int
    max_user_id: int
    sample_user_ids: list[int]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    tmdb_configured: bool
    supabase_configured: bool
    activity_storage: str = Field(description="'supabase' atau 'local'")


# ---------------------------------------------------------------- jelajah, detail, aktivitas


class MovieCard(BaseModel):
    item_id: int
    title: str | None = None
    poster_url: str | None = None
    release_year: str | None = None
    genres: list[str] = Field(default_factory=list)
    avg_rating: float | None = Field(default=None, description="Rata-rata rating dataset")
    n_ratings: int = 0
    match: float | None = Field(default=None, description="Prediksi rating untuk user ini (0.5–5)")
    watched: bool = False
    my_rating: float | None = None


class HeroMovie(MovieCard):
    backdrop_url: str | None = None
    overview: str | None = None
    runtime: int | None = None


class BrowseRow(BaseModel):
    key: str
    title: str
    items: list[MovieCard]


class BrowseResponse(BaseModel):
    user_id: int
    hero: HeroMovie | None = Field(description="Film billboard pertama (sama dengan heroes[0])")
    heroes: list[HeroMovie] = Field(default_factory=list, description="Film billboard bergilir (maks. 3)")
    rows: list[BrowseRow]
    n_watched: int
    n_reviews: int


class ReviewOut(BaseModel):
    user_id: int
    rating: float | None
    review: str | None
    created_at: str
    updated_at: str


class MyActivity(BaseModel):
    watched: bool
    watch_count: int = 0
    last_watched_at: str | None = None
    review: ReviewOut | None = None


class MovieDetail(HeroMovie):
    me: MyActivity | None = None
    reviews: list[ReviewOut]
    similar: list[MovieCard]


class WatchIn(BaseModel):
    item_id: int = Field(gt=0, le=10_000_000)


class WatchOut(BaseModel):
    item_id: int
    watch_count: int
    last_watched_at: str
    storage: str = Field(description="'supabase' atau 'local' (Supabase gagal, disimpan di server dan dikirim ulang nanti)")


class ReviewIn(BaseModel):
    rating: float | None = Field(default=None, ge=0.5, le=5.0)
    review: str | None = Field(default=None, max_length=2000)


class ReviewSaved(BaseModel):
    item_id: int
    review: ReviewOut | None
    storage: str
