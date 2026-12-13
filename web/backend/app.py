"""Aplikasi FastAPI veriFAT Web berbasis PostgreSQL operasional dan DuckDB analitik."""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import duckdb
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from web.backend.api.deps import AppContext
from web.backend.api.routes_auth import router as auth_router
from web.backend.api.routes_monitoring import router as monitoring_router
from web.backend.api.routes_planning import router as planning_router
from web.backend.api.routes_publications import router as publications_router
from web.backend.api.routes_sources import router as sources_router
from web.backend.api.routes_workspace import router as workspace_router
from web.backend.db import (
    DatabaseConfigError,
    PostgresDriverUnavailableError,
    PostgresPool,
    apply_migrations,
    get_dsn,
)
from web.backend.services.duckdb_snapshot import SourceConflict

ROOT = Path(__file__).resolve().parents[2]


def create_app(
    *,
    root: Path | str | None = None,
    db_path: Path | str | None = None,
    pg_dsn: str | None = None,
    run_migrations: bool = True,
) -> FastAPI:
    resolved_root = Path(root or os.getenv("VERIFAT_ROOT", str(ROOT)))
    resolved_db = Path(
        db_path
        or os.getenv("VERIFAT_DUCKDB_PATH")
        or (resolved_root / "state" / "analytics" / "verifat_history.duckdb")
    )
    resolved_dsn = get_dsn(pg_dsn)
    pool = PostgresPool(resolved_dsn)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if run_migrations:
            apply_migrations(resolved_dsn)
        pool.open()
        try:
            yield
        finally:
            pool.close()

    app = FastAPI(
        title="veriFAT Web",
        version="1.0.0",
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
        lifespan=lifespan,
    )
    app.state.ctx = AppContext(
        root=resolved_root,
        db_path=resolved_db,
        pg_dsn=resolved_dsn,
        pool=pool,
    )

    @app.middleware("http")
    async def security_headers(request: Request, call_next: Any):
        response = await call_next(request)
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Frame-Options"] = "DENY"
        return response

    @app.exception_handler(SourceConflict)
    async def handle_conflict(_request: Request, exc: SourceConflict):
        return JSONResponse({"detail": str(exc)}, status_code=409)

    @app.exception_handler(ValueError)
    async def handle_value_error(_request: Request, exc: ValueError):
        return JSONResponse({"detail": str(exc)}, status_code=422)

    @app.exception_handler(duckdb.Error)
    @app.exception_handler(FileNotFoundError)
    @app.exception_handler(DatabaseConfigError)
    @app.exception_handler(PostgresDriverUnavailableError)
    async def handle_unavailable(_request: Request, _exc: Exception):
        return JSONResponse(
            {"detail": "Sumber data belum siap atau sedang digunakan. Periksa konfigurasi dan ulangi."},
            status_code=503,
        )

    app.include_router(auth_router)
    app.include_router(monitoring_router)
    app.include_router(workspace_router)
    app.include_router(publications_router)
    app.include_router(planning_router)
    app.include_router(sources_router)

    dist_dir = Path(__file__).resolve().parents[1] / "frontend" / "dist"
    if dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def spa_entry(full_path: str):
            if full_path.startswith("api/"):
                return JSONResponse({"detail": "Rute API tidak ditemukan."}, status_code=404)
            candidate = (dist_dir / full_path).resolve()
            if full_path and candidate.is_relative_to(dist_dir.resolve()) and candidate.is_file():
                return FileResponse(candidate)
            index_file = dist_dir / "index.html"
            if index_file.is_file():
                return FileResponse(index_file)
            return JSONResponse({"detail": "Berkas antarmuka belum dibangun."}, status_code=404)

    return app


def __getattr__(name: str) -> Any:
    if name == "app":
        return create_app()
    raise AttributeError(f"Modul {__name__!r} tidak memiliki atribut {name!r}.")
