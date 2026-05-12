"""
Main analysis pipeline.

Orchestrates: frame extraction → EfficientNet → face forensics
              → temporal analysis → metadata scan → ensemble scoring.
"""
import os
import time
import mimetypes
from pathlib import Path

from app.utils.frame_extractor import extract_frames, load_image_as_frames
from app.utils.metadata import scan_metadata
from app.models.efficientnet_detector import predict_frames
from app.models.face_detector import analyse_faces
from app.models.temporal_analyzer import analyse_temporal
from app.models.ensemble import compute_verdict, EnsembleInput


IMAGE_MIMES = {"image/jpeg", "image/png", "image/gif", "image/webp"}
VIDEO_MIMES = {"video/mp4", "video/webm", "video/quicktime", "video/avi", "video/x-msvideo"}


def run_pipeline(file_path: str, original_filename: str) -> dict:
    """
    Full analysis pipeline for a single file.

    Args:
        file_path:          Absolute path to the saved temp file.
        original_filename:  Original name from the upload (for display).

    Returns:
        Full result dict ready to be serialised as JSON.
    """
    start = time.perf_counter()

    # ------------------------------------------------------------------ #
    # 1. Detect media type
    # ------------------------------------------------------------------ #
    mime, _ = mimetypes.guess_type(original_filename)
    is_image = mime in IMAGE_MIMES

    # ------------------------------------------------------------------ #
    # 2. Extract frames
    # ------------------------------------------------------------------ #
    if is_image:
        frames, media_meta = load_image_as_frames(file_path)
    else:
        frames, media_meta = extract_frames(file_path, max_frames=30)

    # ------------------------------------------------------------------ #
    # 3. Run sub-models in sequence
    #    (parallelise with asyncio.gather or ThreadPoolExecutor in v2)
    # ------------------------------------------------------------------ #
    efficientnet_result = predict_frames(frames)
    face_result         = analyse_faces(frames)
    temporal_result     = analyse_temporal(frames) if not is_image else _skip_temporal()
    metadata_result     = scan_metadata(file_path)

    # ------------------------------------------------------------------ #
    # 4. Ensemble
    # ------------------------------------------------------------------ #
    ensemble_input = EnsembleInput(
        efficientnet_fake_prob   = efficientnet_result["fake_probability"],
        face_artifact_score      = face_result["artifact_score"],
        temporal_artifact_score  = temporal_result["artifact_score"],
        metadata_score           = float(metadata_result["score"]),
    )
    verdict = compute_verdict(ensemble_input)

    elapsed = round(time.perf_counter() - start, 2)

    # ------------------------------------------------------------------ #
    # 5. Build response
    # ------------------------------------------------------------------ #
    all_flags = (
        face_result["flags"]
        + temporal_result["flags"]
        + metadata_result["flags"]
    )

    scores = [
        {
            "label": "Facial artifact score",
            "value": int(face_result["artifact_score"] * 100),
            "flag":  face_result["artifact_score"] > 0.4,
        },
        {
            "label": "Temporal consistency",
            "value": int(temporal_result.get("consistency_score", 0.5) * 100),
            "flag":  temporal_result["artifact_score"] > 0.4,
        },
        {
            "label": "EfficientNet fake probability",
            "value": int(efficientnet_result["fake_probability"] * 100),
            "flag":  efficientnet_result["fake_probability"] > 0.5,
        },
        {
            "label": "Metadata integrity",
            "value": max(0, 100 - metadata_result["score"]),
            "flag":  metadata_result["score"] > 30,
        },
        {
            "label": "Ensemble fake score",
            "value": int(verdict["fake_probability"] * 100),
            "flag":  verdict["fake_probability"] > 0.5,
        },
    ]

    return {
        # Top-level verdict (matches frontend AnalysisResult shape)
        "verdict":      verdict["verdict"],
        "confidence":   verdict["confidence"],
        "scores":       scores,
        "frameCount":   media_meta["sampled_frames"],
        "duration":     f"{media_meta['duration_s']}s",
        "modelVersion": "TruthLens v0.1-alpha",

        # Extended detail (available for future UI panels)
        "detail": {
            "analysis_time_s":  elapsed,
            "media":            media_meta,
            "flags":            all_flags,
            "fake_probability": verdict["fake_probability"],
            "signal_scores":    verdict["signal_scores"],
            "efficientnet":     efficientnet_result,
            "face":             face_result,
            "temporal":         temporal_result,
            "metadata":         metadata_result,
        },
    }


def _skip_temporal() -> dict:
    """Return a neutral temporal result for single images."""
    return {
        "consistency_score": 1.0,
        "artifact_score":    0.0,
        "flags":             [],
        "details":           {"note": "Temporal analysis skipped for images"},
    }
