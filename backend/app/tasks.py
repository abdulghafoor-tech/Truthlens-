"""
Celery tasks — wraps the analysis pipeline as an async job.
"""
import os
from app.worker import celery_app
from app.pipeline import run_pipeline
from app.config import TEMP_DIR


@celery_app.task(
    bind=True,
    name="tasks.analyze_file",
    max_retries=1,
    soft_time_limit=300,   # 5 min soft limit
    time_limit=360,        # 6 min hard limit
)
def analyze_file_task(self, file_path: str, original_filename: str) -> dict:
    """
    Run the full analysis pipeline in a Celery worker.

    Args:
        file_path:          Absolute path to the saved temp file.
        original_filename:  Original upload filename (for mime detection).

    Returns:
        Analysis result dict (JSON-serialisable).
    """
    try:
        self.update_state(state="PROGRESS", meta={"step": "starting"})
        result = run_pipeline(file_path, original_filename)
        return result
    except Exception as exc:
        # Clean up temp file on failure
        try:
            os.remove(file_path)
        except FileNotFoundError:
            pass
        raise self.retry(exc=exc, countdown=2) if self.request.retries < self.max_retries else exc
    finally:
        # Always clean up temp file after task completes
        try:
            os.remove(file_path)
        except FileNotFoundError:
            pass
