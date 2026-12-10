from collections.abc import Iterator
from typing import Any

import psycopg
from psycopg import Connection
from psycopg.rows import dict_row
from psycopg.types.numeric import FloatLoader
from psycopg_pool import ConnectionPool

from app.config import get_settings

# Postgres returns sums/money as NUMERIC, which would reach the frontend as JSON strings.
# Load them as floats so the API returns real numbers.
psycopg.adapters.register_loader("numeric", FloatLoader)

_pool: ConnectionPool | None = None


def connection_kwargs() -> dict[str, Any]:
    # prepare_threshold=None keeps psycopg compatible with Supabase's transaction-mode pooler.
    return {"row_factory": dict_row, "prepare_threshold": None}


def open_pool() -> None:
    global _pool
    url = get_settings().database_url
    if not url:
        return  # App still starts (health check works); DB endpoints return 503.
    _pool = ConnectionPool(url, min_size=1, max_size=5, kwargs=connection_kwargs(), open=False)
    _pool.open(wait=False)


def close_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


def get_conn() -> Iterator[Connection]:
    """FastAPI dependency that lends a pooled connection for one request."""
    from fastapi import HTTPException

    if _pool is None:
        raise HTTPException(status_code=503, detail="DATABASE_URL is not configured")
    with _pool.connection() as conn:
        yield conn
