# Multi-stage Dockerfile full-stack untuk veriFAT Web (Frontend Vite + Backend FastAPI)
FROM node:22-alpine AS frontend-builder
WORKDIR /build/web/frontend
COPY web/frontend/package.json web/frontend/package-lock.json ./
RUN npm ci
COPY web/frontend/ ./
RUN npm run build

FROM python:3.12-slim AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    VERIFAT_ROOT=/app \
    VERIFAT_DUCKDB_PATH=/app/state/analytics/verifat_history.duckdb
WORKDIR /app

COPY requirements.txt /app/requirements.txt
COPY web/backend/requirements.txt /app/web/backend/requirements.txt
RUN pip install --no-cache-dir -r /app/web/backend/requirements.txt

COPY engine/ /app/engine/
COPY auditor/ /app/auditor/
COPY db/ /app/db/
COPY config/ /app/config/
COPY web/backend/ /app/web/backend/
COPY web/contracts/ /app/web/contracts/
COPY --from=frontend-builder /build/web/frontend/dist /app/web/frontend/dist
COPY web/infra/docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh && mkdir -p /app/state/analytics

EXPOSE 8770
ENTRYPOINT ["/app/docker-entrypoint.sh"]
