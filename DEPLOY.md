# Diagram — Deployment Guide

## Structure
```
.
├── client/          # React + Vite frontend
├── server/          # FastAPI backend (app/, seed.py, requirements.txt)
├── api/             # Vercel serverless entry (index.py + requirements.txt)
├── vercel.json      # Vercel build + function + rewrites
├── Dockerfile       # single all-in-one image (builds client, serves from FastAPI)
├── docker-compose.yml
├── .env             # universal env (gitignored)
└── run.ps1 / run.bat
```

## Local run
```bash
# backend
cd server
pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --port 8000

# frontend (separate terminal)
cd client
npm install
npm run dev
```
Login: `test@gmail.com` / `test@gmail.com`

Or build + serve from one port:
```bash
.\run.ps1        # builds client, starts server on :8000
```

## Vercel (frontend + API in one project)
- `vercel.json` builds `client/` and routes API paths to `api/index.py`.
- `api/index.py` mounts the FastAPI app from `server/` and strips a leading `/api`.
- Vercel requires Python functions in a **root `api/`** directory — that's why `api/` lives at the repo root.

Environment variables (Vercel → Settings → Environment Variables):
```
SECRET_KEY=<long random string>
DATABASE_URL=sqlite:////tmp/app.db
CORS_ORIGINS=*
ALLOWED_HOSTS=*
```
> SQLite on Vercel is ephemeral. For persistence use Postgres:
> `DATABASE_URL=postgresql+psycopg2://user:pass@host:5432/db`

Verify after deploy:
- `https://<app>.vercel.app/health` → `{"status":"ok"}`
- Then sign in / create an account.

## Docker (single image)
```bash
docker compose up --build
# open http://localhost:8000
```
The image builds the client and serves it from FastAPI on port 8000.

## Auth
- Password auth: `POST /auth/register`, `POST /auth/login`, `GET /auth/me` (JWT).
- Per-user data: `/workspace` (pages), `/settings` + `/configs` (AI providers/keys).
