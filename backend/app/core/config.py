"""Configuration lue depuis les variables d'environnement (ou un fichier .env)."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "DOXA Recruitment API"
    database_url: str = "postgresql+psycopg://localhost/doxa"
    test_database_url: str | None = None

    jwt_secret_key: str = "dev-only-insecure-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    storage_dir: str = "./storage"
    max_upload_mb: int = 10

    cors_origins: str = ""

    # Service IA « recherche dans les CV » (agentic-ai/doxa_bridge). Vide = fonctionnalité désactivée (503).
    ai_service_url: str = ""
    ai_service_token: str = ""  # secret partagé backend <-> service IA, jamais exposé au frontend
    ai_service_timeout_seconds: int = 180

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
