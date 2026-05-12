"""
Celery worker — handles long-running analysis jobs asynchronously.

Start with:
    celery -A app.worker worker --loglevel=info --concurrency=2

Redis is used as both broker and result backend.
"""
from celery import Celery
from app.config import REDIS_URL

celery_app = Celery(
    "truthlens",
    broker=REDIS_URL,
    backend=REDIS_URL,
    include=["app.tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    result_expires=3600,          # results kept for 1 hour
    task_track_started=True,
    worker_prefetch_multiplier=1, # one task at a time per worker
    task_acks_late=True,          # re-queue on worker crash
)
