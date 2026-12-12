"""Vercel serverless entrypoint — re-exports the FastAPI backend directly."""
from __future__ import annotations

from server.app.main import app
