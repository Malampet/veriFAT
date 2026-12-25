"""Aplikasi FastAPI veriFAT Web berbasis PostgreSQL operasional dan DuckDB analitik."""

from __future__ import annotations

import logging
import os
import time
from contextlib import asynccontextmanager
from pathlib import Path
from threading import Lock
from typing import Annotated, Any

import duckdb
from fastapi import Depends, FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from web.backend.api.deps import AppContext, get_context
from web.backend.api.routes_admin import router as admin_router
from web.backend.api.routes_approvals import router as approvals_router
from web.backend.api.routes_assistant import router as assistant_router
from web.backend.api.routes_auth import router as auth_router
from web.backend.api.routes_bot import router as bot_router
from web.backend.api.routes_monitoring import bot_bridge_router
from web.backend.api.routes_monitoring import router as monitoring_router
from web.backend.api.routes_notifications import router as notifications_router
from web.backend.api.routes_planning import router as planning_router
from web.backend.api.routes_publications import router as publications_router
from web.backend.api.routes_sources import router as sources_router
from web.backend.api.routes_trends import router as trends_router
from web.backend.api.routes_workspace import entity_context_router
from web.backend.api.routes_workspace import router as workspace_router
from web.backend.db import (
    DatabaseConfigError,
    PostgresDriverUnavailableError,
    PostgresPool,
    apply_migrations,
    get_dsn,
)
from web.backend.services.automation_scheduler import WibAutomationScheduler
from web.backend.services.bot_ai.graphs.checkpointer import (
    close_langgraph_checkpointer,
    init_langgraph_checkpointer,
)
from web.backend.services.duckdb_snapshot import SourceConflict
from web.backend.services.duckdb_sync_worker import DuckDBSyncScheduler
from web.backend.services.wa_transport import probe_gowa_status

LOG = logging.getLogger(__name__)
ROOT = Path(__file__).resolve().parents[2]
_HEALTH_BOT_CACHE_TTL_SEC = 5.0
_HEALTH_BOT_CACHE_LOCK = Lock()
_HEALTH_BOT_CACHE: tuple[float, dict[str, Any]] | None = None


def _get_public_bot_health() -> dict[str, Any]:
    """Mengambil ringkasan status GoWA untuk endpoint publik dengan cache TTL 5 detik."""
    global _HEALTH_BOT_CACHE
    use_cache = not os.getenv("PYTEST_CURRENT_TEST")
    now = time.monotonic()
    if use_cache:
        with _HEALTH_BOT_CACHE_LOCK:
            if _HEALTH_BOT_CACHE is not None and (now - _HEALTH_BOT_CACHE[0]) < _HEALTH_BOT_CACHE_TTL_SEC:
                return dict(_HEALTH_BOT_CACHE[1])
    raw = probe_gowa_status(timeout_sec=2.0)
    summary = {
        "status": str(raw.get("status") or "unreachable"),
        "device_connected": bool(raw.get("device_connected")),
    }
    if use_cache:
        with _HEALTH_BOT_CACHE_LOCK:
            _HEALTH_BOT_CACHE = (now, summary)
    return dict(summary)


def _load_infra_env_defaults(root: Path) -> None:
    """Memuat web/infra/.env sebagai nilai bawaan bila belum di-set di lingkungan proses."""
    if os.getenv("PYTEST_CURRENT_TEST"):
        return
    env_path = root / "web" / "infra" / ".env"
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        if key and key not in os.environ:
            os.environ[key] = value


def create_app(
    *,
    root: Path | str | None = None,
    db_path: Path | str | None = None,
    pg_dsn: str | None = None,
    run_migrations: bool = True,
) -> FastAPI:
    _load_infra_env_defaults(Path(root) if root else ROOT)
    resolved_root = Path(root or os.getenv("VERIFAT_ROOT", str(ROOT)))
    resolved_db = Path(
        db_path
        or os.getenv("VERIFAT_DUCKDB_PATH")
        or (resolved_root / "state" / "analytics" / "verifat_history.duckdb")
    )
    resolved_dsn = get_dsn(pg_dsn)
    pool = PostgresPool(resolved_dsn)

    scheduler = DuckDBSyncScheduler(resolved_root, resolved_db)
    wib_scheduler = WibAutomationScheduler(pool, resolved_root, resolved_db)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if run_migrations:
            apply_migrations(resolved_dsn)
        pool.open()
        init_langgraph_checkpointer(resolved_dsn)
        scheduler.start()
        wib_scheduler.start()
        if not os.getenv("PYTEST_CURRENT_TEST"):
            bot_status = probe_gowa_status(timeout_sec=2.5)
            if bot_status["status"] == "active":
                LOG.info(
                    "[veriFAT] Gateway Bot WhatsApp aktif (%s, perangkat=%s, nomor=%s).",
                    bot_status.get("endpoint_host") or "terkonfigurasi",
                    bot_status.get("device_id") or "-",
                    bot_status.get("masked_bot_phone") or "-",
                )
            else:
                LOG.warning(
                    "[veriFAT] Gateway Bot WhatsApp belum siap (%s): %s",
                    bot_status["status"],
                    bot_status["message"],
                )
        try:
            yield
        finally:
            wib_scheduler.stop()
            scheduler.stop()
            close_langgraph_checkpointer()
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

    @app.get("/api/v1/health", tags=["Sistem"])
    def system_health(ctx: Annotated[AppContext, Depends(get_context)]) -> dict[str, Any]:
        pg_ok = False
        try:
            with ctx.pool.transaction() as conn:
                conn.execute("SELECT 1")
            pg_ok = True
        except Exception:  # noqa: BLE001 - health check must degrade cleanly
            pg_ok = False
        duckdb_ok = ctx.db_path.is_file()
        bot_summary = _get_public_bot_health()
        return {
            "ok": pg_ok,
            "service": "verifat-web",
            "postgres": "ok" if pg_ok else "error",
            "duckdb": "ok" if duckdb_ok else "missing",
            "whatsapp_bot": bot_summary,
        }

    app.include_router(auth_router)
    app.include_router(admin_router)
    app.include_router(approvals_router)
    app.include_router(assistant_router)
    app.include_router(bot_router)
    app.include_router(bot_bridge_router)
    app.include_router(monitoring_router)
    app.include_router(notifications_router)
    app.include_router(entity_context_router)
    app.include_router(workspace_router)
    app.include_router(publications_router)
    app.include_router(planning_router)
    app.include_router(sources_router)
    app.include_router(trends_router)

    dist_dir = Path(__file__).resolve().parents[1] / "frontend" / "dist"
    if dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

        @app.api_route(
            "/{full_path:path}",
            methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
            include_in_schema=False,
        )
        def spa_entry(full_path: str, request: Request):
            if full_path.startswith("api/"):
                return JSONResponse({"detail": "Rute API tidak ditemukan."}, status_code=404)
            if request.method != "GET":
                return JSONResponse({"detail": "Metode tidak diizinkan."}, status_code=405)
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
