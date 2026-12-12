"""Vercel serverless entrypoint.

Mounts the FastAPI backend so the static frontend (served by Vercel) and the
API share one deployment. Handles both ``/api/...`` and ``/...`` request paths
so it works regardless of how Vercel forwards the path.
"""
from __future__ import annotations

import sys
from pathlib import Path

# Locate the backend package (server/) regardless of the bundle layout.
_here = Path(__file__).resolve()
for _base in (_here.parent.parent, _here.parent, Path.cwd()):
    _candidate = _base / "server"
    if _candidate.is_dir():
        sys.path.insert(0, str(_candidate))
        break

from fastapi import FastAPI  # noqa: E402
from app.main import app as backend  # noqa: E402


class StripApiPrefix:
    """ASGI middleware that removes a leading ``/api`` from the request path."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope.get("type") == "http":
            path = scope.get("path", "")
            if path == "/api" or path.startswith("/api/"):
                scope = dict(scope)
                scope["path"] = path[4:] or "/"
                raw = scope.get("raw_path")
                if raw:
                    scope["raw_path"] = raw[4:] or b"/"
        await self.app(scope, receive, send)


app = FastAPI()
app.add_middleware(StripApiPrefix)
app.mount("/", backend)
