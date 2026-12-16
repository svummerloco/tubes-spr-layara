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


class RecommendationResponse(BaseModel):
    user_id: int
    cluster: int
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
