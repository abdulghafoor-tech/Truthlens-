"""
Async analysis endpoints — for large files that exceed synchronous timeout limits.

POST /analyze/async   → submits job, returns { job_id }
GET  /analyze/status/{job_id} → polls job state
"""
import os
import uuid
import aiofiles
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks
from celery.result import AsyncResult

from app.config import MAX_UPLOAD_MB, TEMP_DIR
from app.worker import celery_app

router = APIRouter()

ACCEPTED_MIMES = {
    "video/mp4", "video/webm", "video/quicktime",
    "video/avi", "video/x-msvideo",
    "image/jpeg", "image/png", "image/gif", "image/webp",
}
MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024


@router.post("/analyze/async", status_code=202)
async def analyze_async(file: UploadFile = File(...)):
    """
    Submit a file for async analysis.
    Returns a job_id that can be polled via GET /analyze/status/{job_id}.
    """
    if file.content_type not in ACCEPTED_MIMES:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported media type: {file.content_type}.",
        )

    suffix = Path(file.filename or "upload").suffix or ".tmp"
    tmp_path = os.path.join(TEMP_DIR, f"{uuid.uuid4().hex}{suffix}")

    total_bytes = 0
    try:
        async with aiofiles.open(tmp_path, "wb") as out:
            while chunk := await file.read(1024 * 1024):
                total_bytes += len(chunk)
                if total_bytes > MAX_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File too large. Max {MAX_UPLOAD_MB} MB.",
                    )
                await out.write(chunk)
    except HTTPException:
        _cleanup(tmp_path)
        raise
    except Exception as e:
        _cleanup(tmp_path)
        raise HTTPException(status_code=500, detail=f"Upload failed: {e}")

    # Dispatch to Celery worker
    from app.tasks import analyze_file_task
    task = analyze_file_task.delay(tmp_path, file.filename or "upload")

    return {"job_id": task.id, "status": "queued"}


@router.get("/analyze/status/{job_id}")
async def get_job_status(job_id: str):
    """
    Poll the status of an async analysis job.

    Returns:
        - status: "queued" | "running" | "done" | "failed"
        - result: analysis result dict (only when status == "done")
        - error:  error message (only when status == "failed")
    """
    task_result = AsyncResult(job_id, app=celery_app)

    state = task_result.state

    if state == "PENDING":
        return {"job_id": job_id, "status": "queued"}

    if state == "STARTED" or state == "PROGRESS":
        meta = task_result.info or {}
        return {"job_id": job_id, "status": "running", "step": meta.get("step", "")}

    if state == "SUCCESS":
        return {"job_id": job_id, "status": "done", "result": task_result.result}

    if state == "FAILURE":
        return {
            "job_id": job_id,
            "status": "failed",
            "error": str(task_result.result),
        }

    return {"job_id": job_id, "status": state.lower()}


def _cleanup(path: str) -> None:
    try:
        os.remove(path)
    except FileNotFoundError:
        pass
