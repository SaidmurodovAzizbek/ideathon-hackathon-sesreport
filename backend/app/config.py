from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./data/sesreport.db"
    media_dir: Path = Path("./data/media")
    admin_token: str = "change-me"
    bot_token: str = ""
    cors_origins: list[str] = ["http://localhost:5173"]
    seed_demo: bool = True
    allow_no_photos: bool = False
    max_photo_bytes: int = 8 * 1024 * 1024
    init_data_ttl: int = 24 * 3600


@lru_cache
def get_settings() -> Settings:
    return Settings()
