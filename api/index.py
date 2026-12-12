"""Vercel serverless entrypoint — re-exports the FastAPI backend directly."""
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
    from server.app.main import app  # noqa: F401,E402
except Exception as exc:  # pragma: no cover
    app = FastAPI()  # type: ignore[assignment]
    _import_error = f"{type(exc).__name__}: {exc}\n{traceback.format_exc()}"

    @app.api_route(
        "/{full_path:path}",
        methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    )
    def _diagnostic(full_path: str) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Backend import failed", "error": _import_error},
        )
