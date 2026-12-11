"""FastAPI application entrypoint for TraceGuard 2.0."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routers import auth_routes, code_routes, media_routes, report_routes, viva_routes


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="TraceGuard 2.0 API",
    description="AI-Assisted Code Comprehension, Camera-Enabled & Voice-Based Automated Viva Assessment Platform",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(code_routes.router)
app.include_router(viva_routes.router)
app.include_router(media_routes.router)
app.include_router(report_routes.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "TraceGuard 2.0 API", "version": "2.0.0"}
