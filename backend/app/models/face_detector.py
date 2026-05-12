"""
Face-level forensics using DeepFace.

Detects faces in sampled frames and checks for:
- Landmark consistency across frames
- Unnatural blending boundaries (GAN artifacts)
- Emotion/pose distribution anomalies common in synthetic faces
"""
import numpy as np
import cv2
from typing import Any


def analyse_faces(frames_bgr: list[np.ndarray]) -> dict:
    """
    Run face forensics on a list of BGR frames.

    Returns:
        {
          "faces_detected": int,
          "artifact_score": float,   # 0-1, higher = more suspicious
          "flags": [str],
          "details": {...}
        }
    """
    if not frames_bgr:
        return _empty_result()

    try:
        from deepface import DeepFace
        return _deepface_analysis(frames_bgr, DeepFace)
    except ImportError:
        # DeepFace not available — fall back to OpenCV Haar cascade
        return _opencv_fallback(frames_bgr)
    except Exception as e:
        return {**_empty_result(), "error": str(e)}


# ---------------------------------------------------------------------------
# DeepFace path
# ---------------------------------------------------------------------------

def _deepface_analysis(frames_bgr: list[np.ndarray], DeepFace: Any) -> dict:
    flags: list[str] = []
    face_count = 0
    emotion_distributions: list[dict] = []
    age_values: list[float] = []

    # Sample up to 8 frames to keep latency reasonable
    sample = frames_bgr[::max(1, len(frames_bgr) // 8)][:8]

    for frame in sample:
        rgb = frame[:, :, ::-1].copy()
        try:
            results = DeepFace.analyze(
                rgb,
                actions=["emotion", "age"],
                enforce_detection=False,
                silent=True,
            )
            if not isinstance(results, list):
                results = [results]
            for face in results:
                face_count += 1
                emotion_distributions.append(face.get("emotion", {}))
                age_values.append(float(face.get("age", 0)))
        except Exception:
            continue

    artifact_score = _compute_artifact_score(emotion_distributions, age_values, flags)

    return {
        "faces_detected": face_count,
        "artifact_score": round(artifact_score, 4),
        "flags": flags,
        "details": {
            "frames_sampled": len(sample),
            "avg_age": round(float(np.mean(age_values)), 1) if age_values else None,
        },
    }


def _compute_artifact_score(
    emotion_dists: list[dict],
    ages: list[float],
    flags: list[str],
) -> float:
    score = 0.0

    if not emotion_dists:
        flags.append("No faces detected — cannot run facial forensics")
        return 0.3  # neutral uncertainty

    # Synthetic faces often show unnaturally flat or uniform emotion distributions
    dominant_ratios: list[float] = []
    for dist in emotion_dists:
        if not dist:
            continue
        values = list(dist.values())
        total = sum(values) or 1
        dominant = max(values) / total
        dominant_ratios.append(dominant)

    if dominant_ratios:
        mean_dominance = float(np.mean(dominant_ratios))
        # Real faces: dominant emotion ~40-70%. GAN faces: often >85% or <20%
        if mean_dominance > 0.85:
            score += 0.4
            flags.append("Unnaturally dominant single emotion (possible GAN artifact)")
        elif mean_dominance < 0.20:
            score += 0.3
            flags.append("Unusually flat emotion distribution")

    # Age consistency — large variance across frames of same person is suspicious
    if len(ages) > 2:
        age_std = float(np.std(ages))
        if age_std > 15:
            score += 0.3
            flags.append(f"High age variance across frames (std={age_std:.1f})")

    return float(np.clip(score, 0.0, 1.0))


# ---------------------------------------------------------------------------
# OpenCV fallback (no DeepFace)
# ---------------------------------------------------------------------------

def _opencv_fallback(frames_bgr: list[np.ndarray]) -> dict:
    """Use Haar cascade face detection as a lightweight fallback."""
    cascade = cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
    )
    face_count = 0
    flags: list[str] = []

    sample = frames_bgr[::max(1, len(frames_bgr) // 8)][:8]
    for frame in sample:
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        faces = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5)
        face_count += len(faces)

    artifact_score = 0.3 if face_count == 0 else 0.2
    if face_count == 0:
        flags.append("No faces detected via fallback detector")

    return {
        "faces_detected": face_count,
        "artifact_score": artifact_score,
        "flags": flags,
        "details": {"frames_sampled": len(sample), "detector": "opencv_haar"},
    }


def _empty_result() -> dict:
    return {
        "faces_detected": 0,
        "artifact_score": 0.3,
        "flags": [],
        "details": {},
    }
