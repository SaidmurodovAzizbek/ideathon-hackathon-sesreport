# Single-service Docker image for Render (Frontend + Telegram Bot + Click & Collect API)

# 1) Build React frontend
FROM node:22-alpine AS web-build
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ .
ARG VITE_TG_BOT_URL=https://t.me/smile_gamessbot
ARG VITE_ALLOW_SKIP_PHOTOS=1
ENV VITE_TG_BOT_URL=$VITE_TG_BOT_URL
ENV VITE_ALLOW_SKIP_PHOTOS=$VITE_ALLOW_SKIP_PHOTOS
RUN npm run build

# 2) Run Telegram bot + aiohttp server (serves /api/* and compiled SPA from /app/static)
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    WEB_HOST=0.0.0.0 \
    STATIC_DIR=/app/static \
    DATA_DIR=/app/data

WORKDIR /app
COPY bot/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY bot/app ./app
COPY --from=web-build /web/dist ./static

RUN useradd -m appuser && mkdir -p /app/data && chown -R appuser:appuser /app/data
USER appuser

EXPOSE 10000
CMD ["python", "-m", "app.main"]
