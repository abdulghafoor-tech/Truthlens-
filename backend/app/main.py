"""
TruthLens — FastAPI application entry point.
"""
import logging
import sys
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import CORS_ORIGINS
from app.middleware import RequestIDMiddleware, RateLimitMiddleware
from app.routes.health import router as health_router
from app.routes.analyze import router as analyze_router
from app.routes.analyze_async import router as analyze_async_router

# ---------------------------------------------------------------------------
# Structured logging — JSON-friendly format for production log aggregators
# ---------------------------------------------------------------------------
logging.basicConfig(
    stream=sys.stdout,
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
    datefmt="%Y-%m-%dT%H:%M:%S",
)
logger = logging.getLogger("truthlens")

# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(
    title="TruthLens API",
    description="Deepfake and AI-generated media detection API",
    version="0.1.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ---- Middleware (order matters — outermost first) ----
app.add_middleware(RequestIDMiddleware)
app.add_middleware(
    RateLimitMiddleware,
    max_requests=10,   # 10 analysis requests per IP per minute
    window_seconds=60,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Routers ----
app.include_router(health_router)
app.include_router(analyze_router)
app.include_router(analyze_async_router)


@app.get("/", tags=["root"])
async def root():
    return {
        "name": "TruthLens API",
        "version": "0.1.0",
        "docs": "/docs",
        "endpoints": {
            "sync_analyze":  "POST /analyze",
            "async_analyze": "POST /analyze/async",
            "job_status":    "GET  /analyze/status/{job_id}",
            "health":        "GET  /health",
        },
    }


@app.on_event("startup")
async def startup():
    logger.info("TruthLens API starting up")


@app.on_event("shutdown")
async def shutdown():
    logger.info("TruthLens API shutting down")
