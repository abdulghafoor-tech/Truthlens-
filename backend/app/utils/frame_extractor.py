"""
Extracts frames from a video file using OpenCV.
Returns a list of numpy arrays (BGR frames).
"""
import cv2
import numpy as np
from pathlib import Path


def extract_frames(
    video_path: str,
    max_frames: int = 30,
    target_size: tuple[int, int] = (224, 224),
) -> tuple[list[np.ndarray], dict]:
    """
    Extract evenly-spaced frames from a video.

    Args:
        video_path:   Path to the video file.
        max_frames:   Maximum number of frames to sample.
        target_size:  Resize each frame to (width, height).

    Returns:
        frames:  List of BGR numpy arrays.
        meta:    Dict with fps, total_frames, duration_s, width, height.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError(f"Cannot open video: {video_path}")

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    duration_s = total_frames / fps if fps > 0 else 0.0

    # Pick evenly-spaced indices
    if total_frames <= max_frames:
        indices = list(range(total_frames))
    else:
        step = total_frames / max_frames
        indices = [int(i * step) for i in range(max_frames)]

    frames: list[np.ndarray] = []
    for idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
        ret, frame = cap.read()
        if not ret:
            continue
        frame = cv2.resize(frame, target_size)
        frames.append(frame)

    cap.release()

    meta = {
        "fps": round(fps, 2),
        "total_frames": total_frames,
        "sampled_frames": len(frames),
        "duration_s": round(duration_s, 2),
        "width": width,
        "height": height,
    }
    return frames, meta


def load_image_as_frames(
    image_path: str,
    target_size: tuple[int, int] = (224, 224),
) -> tuple[list[np.ndarray], dict]:
    """Wrap a single image as a one-frame list so the pipeline stays uniform."""
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Cannot read image: {image_path}")
    img = cv2.resize(img, target_size)
    meta = {
        "fps": 0,
        "total_frames": 1,
        "sampled_frames": 1,
        "duration_s": 0.0,
        "width": img.shape[1],
        "height": img.shape[0],
    }
    return [img], meta
