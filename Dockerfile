# ---------- Stage 1: build the frontend ----------
FROM node:20-alpine AS frontend
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---------- Stage 2: backend + built UI ----------
FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

COPY server/requirements.txt ./server/requirements.txt
RUN pip install --no-cache-dir -r server/requirements.txt

COPY server ./server
COPY --from=frontend /app/dist ./dist

# SQLite lives here; mount a volume to persist it.
RUN mkdir -p /app/server/data
VOLUME ["/app/server/data"]

WORKDIR /app/server
EXPOSE 8000

# gunicorn with uvicorn workers; honours $PORT when the platform sets it.
CMD ["sh", "-c", "gunicorn app.main:app -k uvicorn.workers.UvicornWorker -w 2 -b 0.0.0.0:${PORT:-8000}"]
