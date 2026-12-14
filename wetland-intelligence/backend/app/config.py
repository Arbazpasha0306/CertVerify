"""Application configuration loaded from environment variables."""

import os
from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Wetland Intelligence – Global Monitoring & Conservation Platform"
    app_env: str = "development"
    debug: bool = True

    # Database (defaults to local SQLite; set postgresql+psycopg2://... for PostGIS)
    database_url: str = "sqlite:///./data/wetland_intelligence.db"

    # Security
    jwt_secret_key: str = os.getenv(
        "JWT_SECRET_KEY",
        "dev-only-wetland-intelligence-secret-change-in-production-9f8e7d6c5b4a",
    )
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 480

    # CORS
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Optional Gemini API integration
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Optional Google Earth Engine
    gee_enabled: bool = False
    gee_service_account: str = ""
    gee_private_key_path: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
