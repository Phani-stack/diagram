# Excalidraw AI Backend

FastAPI backend that owns authentication, per-user AI provider settings, and all
model interaction (Groq, OpenAI, Anthropic/Claude). The frontend never sees API
keys — they are stored encrypted per user.

## Features

- Email/password auth with JWT bearer tokens.
- Multi-user: each user has their own provider, model and API key.
- API keys encrypted at rest (Fernet, derived from `SECRET_KEY`).
- Provider adapters: Groq, OpenAI (OpenAI-compatible), Anthropic (Claude).
- Core AI logic (prompts, mode detection, normalization, validation, repair) runs
  on the server and returns the same `AiResult` JSON the frontend expects.

## Setup

```bash
cd server
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS/Linux
# source .venv/bin/activate

pip install -r requirements.txt
copy .env.example .env   # then edit SECRET_KEY
uvicorn app.main:app --reload --port 8000
```

Open http://localhost:8000/docs for the interactive API docs.

## Endpoints

| Method | Path              | Auth | Description                          |
| ------ | ----------------- | ---- | ------------------------------------ |
| POST   | `/auth/register`  | no   | Create account, returns JWT          |
| POST   | `/auth/login`     | no   | Log in, returns JWT                  |
| GET    | `/auth/me`        | yes  | Current user                         |
| GET    | `/providers`      | no   | Supported providers + models         |
| GET    | `/settings`       | yes  | Current provider/model (key masked)  |
| PUT    | `/settings`       | yes  | Update provider/model/API key        |
| POST   | `/ai/generate`    | yes  | Generate a diagram via the provider  |
| GET    | `/health`         | no   | Health check                         |

## Notes

- `SECRET_KEY` must be a long random string in production. Changing it invalidates
  existing tokens and stored API keys.
- SQLite is used by default (`data/app.db`). Set `DATABASE_URL` for Postgres/MySQL.
- The frontend calls this server; configure its base URL with `VITE_API_URL`
  (defaults to `http://localhost:8000`).
