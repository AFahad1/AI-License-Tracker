from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from psycopg import Connection

from app.config import get_settings
from app.db import close_pool, get_conn, open_pool
from app.routers import dashboard, departments, licenses


@asynccontextmanager
async def lifespan(_: FastAPI):
    open_pool()
    yield
    close_pool()


settings = get_settings()
app = FastAPI(title="AI License Tracker API", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["*"],
)


@app.get("/health", tags=["health"])
def health() -> dict:
    return {"status": "ok", "env": settings.app_env}


@app.get("/health/db", tags=["health"])
def health_db(conn: Connection = Depends(get_conn)) -> dict:
    conn.execute("select 1")
    return {"status": "ok", "database": "reachable"}


app.include_router(dashboard.router)
app.include_router(licenses.router)
app.include_router(departments.router)
