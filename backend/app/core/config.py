"""
Centralized application configuration.
All environment-driven values are read once here — nowhere else in the
codebase should call os.environ / os.getenv directly.
"""
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # App
    ENVIRONMENT: str = "development"
    PROJECT_NAME: str = "AI Meeting OS"
    API_V1_PREFIX: str = "/api"

    # Security
    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Database
    DATABASE_URL: str

    # CORS
    FRONTEND_URL: str = "http://localhost:5173"

    # Google OAuth
    GOOGLE_CLIENT_ID: str | None = None
    GOOGLE_CLIENT_SECRET: str | None = None
    GOOGLE_REDIRECT_URI: str | None = None

    # AI layer (used starting Phase 3)
    GEMINI_API_KEY: str | None = None
    CHROMA_PERSIST_DIR: str = "./chroma_store"

    # File storage (Phase 2). Local disk for now; swap for S3/GCS in production
    # by replacing app/services/storage.py's implementation behind the same interface.
    UPLOAD_DIR: str = "./uploads"
    MAX_UPLOAD_MB: int = 500
    WHISPER_MODEL_SIZE: str = "base"  # tiny|base|small|medium|large-v3 — trade speed vs accuracy


    # Email (used starting Phase 5)
    SMTP_HOST: str | None = None
    SMTP_PORT: int = 587
    SMTP_USER: str | None = None
    SMTP_PASSWORD: str | None = None
    SMTP_FROM_EMAIL: str = "no-reply@aimeetingos.app"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
