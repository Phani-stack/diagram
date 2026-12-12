"""Vercel serverless entrypoint — re-exports the FastAPI backend directly."""
from __future__ import annotations

import sys

sys.path.insert(0, "server")

from server.app.main import app as _app

app = _app

def handler(request):
    return app(request)
