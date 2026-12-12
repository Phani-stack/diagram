"""Vercel serverless entrypoint — re-exports the FastAPI backend directly."""
from __future__ import annotations

import sys
import traceback
from pathlib import Path

# Ensure the function directory (api/) is importable so the bundled `server`
# package (copied in during the Vercel build) resolves.
_here = Path(__file__).resolve().parent
if str(_here) not in sys.path:
    sys.path.insert(0, str(_here))

from fastapi import FastAPI  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402

app = FastAPI()

try:
    from server.app.main import app as _backend_app  # noqa: E402

    app = _backend_app
except Exception as exc:  # pragma: no cover
    _err = f"{type(exc).__name__}: {exc}\n{traceback.format_exc()}"

    @app.api_route(
        "/{full_path:path}",
        methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    )
    def _diagnostic(full_path: str) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={"detail": "Backend import failed", "error": _err},
        )
