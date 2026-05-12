"""
Temporal consistency analysis.

Real videos have smooth inter-frame motion.
AI-generated / deepfake videos often show:
- Flickering (high frame-to-frame pixel variance)
- Unnatural optical flow patterns
- Inconsistent lighting across frames
"""
import numpy as np
import cv2


def analyse_temporal(frames_bgr: list[np.ndarray]) -> dict:
    """
    Analyse temporal consistency across frames.

    Returns:
        {
          "consistency_score": float,  # 0-1, higher = more consistent (real)
          "artifact_score": float,     # 0-1, higher = more suspicious
          "flags": [str],
          "details": {...}
        }
    """
    if len(frames_bgr) < 2:
        return {
            "consistency_score": 0.5,
            "artifact_score": 0.3,
            "flags": ["Too few frames for temporal analysis"],
            "details": {},
        }

    flags: list[str] = []

    # --- 1. Frame-to-frame pixel difference (flicker detection) ---
    diffs: list[float] = []
    for i in range(1, len(frames_bgr)):
        prev = frames_bgr[i - 1].astype(np.float32)
        curr = frames_bgr[i].astype(np.float32)
        diff = float(np.mean(np.abs(curr - prev)))
        diffs.append(diff)

    mean_diff = float(np.mean(diffs))
    std_diff = float(np.std(diffs))

    # High std relative to mean = flickering
    flicker_ratio = std_diff / (mean_diff + 1e-6)

    # --- 2. Optical flow magnitude variance ---
    flow_mags: list[float] = []
    grays = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in frames_bgr]
    for i in range(1, min(len(grays), 10)):  # cap at 10 pairs for speed
        flow = cv2.calcOpticalFlowFarneback(
            grays[i - 1], grays[i],
            None, 0.5, 3, 15, 3, 5, 1.2, 0,
        )
        mag, _ = cv2.cartToPolar(flow[..., 0], flow[..., 1])
        flow_mags.append(float(np.mean(mag)))

    flow_std = float(np.std(flow_mags)) if flow_mags else 0.0

    # --- 3. Brightness consistency ---
    brightness = [float(np.mean(f)) for f in frames_bgr]
    brightness_std = float(np.std(brightness))

    # --- Scoring ---
    artifact_score = 0.0

    if flicker_ratio > 1.5:
        artifact_score += 0.35
        flags.append(f"High inter-frame flicker (ratio={flicker_ratio:.2f})")

    if flow_std > 3.0:
        artifact_score += 0.30
        flags.append(f"Irregular optical flow variance (std={flow_std:.2f})")

    if brightness_std > 20:
        artifact_score += 0.20
        flags.append(f"Inconsistent brightness across frames (std={brightness_std:.1f})")

    artifact_score = float(np.clip(artifact_score, 0.0, 1.0))
    consistency_score = round(1.0 - artifact_score, 4)

    return {
        "consistency_score": consistency_score,
        "artifact_score": round(artifact_score, 4),
        "flags": flags,
        "details": {
            "mean_frame_diff": round(mean_diff, 2),
            "flicker_ratio": round(flicker_ratio, 3),
            "flow_std": round(flow_std, 3),
            "brightness_std": round(brightness_std, 2),
            "frames_analysed": len(frames_bgr),
        },
    }
