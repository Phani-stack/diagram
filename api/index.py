"""Vercel serverless entrypoint.

Mounts the FastAPI backend under /api so the static frontend (served by Vercel)
and the API share one deployment.
"""
from __future__ import annotations

import sys
from pathlib import Path

# Make the backend package importable (repo_root/server).
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "server"))

from fastapi import FastAPI  # noqa: E402
from app.main import app as backend  # noqa: E402

app = FastAPI()
app.mount("/api", backend)
