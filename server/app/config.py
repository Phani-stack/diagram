"""Application configuration loaded from environment variables."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

# Load the universal .env at the repo root, then any local .env.
load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")
load_dotenv()


class Settings:
    def __init__(self) -> None:
        self.secret_key: str = os.getenv("SECRET_KEY", "dev-insecure-secret-change-me")
        # Vercel's filesystem is ephemeral; use /tmp there (or set DATABASE_URL
        # to a Postgres URL for persistence).
        default_db = "sqlite:////tmp/app.db" if os.getenv("VERCEL") else "sqlite:///./data/app.db"
        self.database_url: str = os.getenv("DATABASE_URL", default_db)
        self.cors_origins: list[str] = [
            o.strip()
            for o in os.getenv(
                "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
            ).split(",")
            if o.strip()
        ]
        self.access_token_expire_minutes: int = int(
            os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080")
        )
        self.allowed_hosts: list[str] = [
            h.strip() for h in os.getenv("ALLOWED_HOSTS", "*").split(",") if h.strip()
        ]
        self.algorithm: str = "HS256"


@lru_cache
def get_settings() -> Settings:
    return Settings()
