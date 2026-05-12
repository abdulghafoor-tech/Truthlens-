"""
POST /analyze  — main analysis endpoint.
"""
import os
import uuid
import aiofiles
from pathlib import Path
from fastapi import APIRouter, UploadFile, File, HTTPException, BackgroundTasks

from app.config import MAX_UPLOAD_MB, TEMP_DIR
from app.pipeline import run_pipeline

router = APIRouter()

ACCEPTED_MIMES = {
    "video/mp4", "video/webm", "video/quicktime",
    "video/avi", "video/x-msvideo",
    "image/jpeg", "image/png", "image/gif", "image/webp",
}
MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024


@router.post("/analyze")
async def analyze(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
):
    # ---- Validate mime type ----
    if file.content_type not in ACCEPTED_MIMES:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported media type: {file.content_type}. "
                   f"Accepted: MP4, WebM, MOV, AVI, JPG, PNG.",
        )

    # ---- Save to temp file ----
    suffix = Path(file.filename or "upload").suffix or ".tmp"
    tmp_path = os.path.join(TEMP_DIR, f"{uuid.uuid4().hex}{suffix}")

    total_bytes = 0
    try:
        async with aiofiles.open(tmp_path, "wb") as out:
            while chunk := await file.read(1024 * 1024):  # 1 MB chunks
                total_bytes += len(chunk)
                if total_bytes > MAX_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail=f"File too large. Maximum size is {MAX_UPLOAD_MB} MB.",
                    )
                await out.write(chunk)
    except HTTPException:
        _cleanup(tmp_path)
        raise
    except Exception as e:
        _cleanup(tmp_path)
        raise HTTPException(status_code=500, detail=f"Upload failed: {e}")

    # ---- Run pipeline (sync, runs in thread pool via FastAPI) ----
    try:
        result = run_pipeline(tmp_path, file.filename or "upload")
    except Exception as e:
        _cleanup(tmp_path)
        raise HTTPException(status_code=500, detail=f"Analysis failed: {e}")

    # ---- Schedule temp file cleanup ----
    background_tasks.add_task(_cleanup, tmp_path)

    return result


def _cleanup(path: str) -> None:
    try:
        os.remove(path)
    except FileNotFoundError:
        pass
