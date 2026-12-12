"""Vercel serverless entrypoint.

Mounts the FastAPI backend so the static frontend (served by Vercel) and the
API share one deployment. Handles both ``/api/...`` and ``/...`` request paths
so it works regardless of how Vercel forwards the path.
"""
from __future__ import annotations

import sys
import traceback
from pathlib import Path

# Locate the backend package (server/) regardless of the bundle layout.
_here = Path(__file__).resolve()
for _base in (_here.parent.parent, _here.parent, Path.cwd()):
    _candidate = _base / "server"
    if _candidate.is_dir():
        sys.path.insert(0, str(_candidate))
        break

from fastapi import FastAPI  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402

_import_error: str | None = None
try:
    from app.main import app as backend  # noqa: E402
except Exception as exc:  # pragma: no cover
    backend = None  # type: ignore[assignment]
    _import_error = f"{type(exc).__name__}: {exc}\n{traceback.format_exc()}"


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

if backend is not None:
    app.mount("/", backend)
else:

    @app.get("/{full_path:path}")
    def _diagnostic(full_path: str) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Backend import failed", "error": _import_error},
        )
