"""Application configuration loaded from environment variables."""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

# Load the universal .env at the repo root, then any local .env.
load_dotenv(Path(__file__).resolve().parent.parent.parent / ".env")
load_dotenv()


def _on_vercel() -> bool:
    return bool(
        os.getenv("VERCEL")
        or os.getenv("VERCEL_ENV")
        or os.getenv("NOW_BUILDER")
    )


class Settings:
    def __init__(self) -> None:
        self.secret_key: str = os.getenv("SECRET_KEY", "dev-insecure-secret-change-me")
        # Vercel's filesystem is read-only except /tmp, so any relative SQLite
        # path must be redirected there. Absolute SQLite paths and Postgres
        # URLs are left untouched.
        url = os.getenv("DATABASE_URL", "")
        if _on_vercel() and (
            not url or (url.startswith("sqlite:///") and not url.startswith("sqlite:////"))
        ):
            url = "sqlite:////tmp/app.db"
        self.database_url: str = url or "sqlite:///./data/app.db"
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
