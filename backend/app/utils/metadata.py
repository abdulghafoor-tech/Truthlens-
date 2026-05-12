"""
Lightweight metadata forensics.
Checks for suspicious patterns in file headers and codec info.
"""
import os
import struct
from pathlib import Path


# Known AI-generation tool signatures found in file metadata
_SUSPICIOUS_CREATORS = {
    "runway", "pika", "sora", "stable diffusion", "midjourney",
    "kling", "gen-2", "gen-3", "synthesia", "d-id", "heygen",
    "deepfacelab", "faceswap", "reface",
}


def scan_metadata(file_path: str) -> dict:
    """
    Return a metadata forensics report for the given file.

    Returns:
        {
          "score": 0-100  (higher = more suspicious),
          "flags": [str],
          "info": {key: value}
        }
    """
    path = Path(file_path)
    flags: list[str] = []
    info: dict = {}

    # --- Basic file info ---
    size_mb = path.stat().st_size / (1024 * 1024)
    info["file_size_mb"] = round(size_mb, 2)
    info["extension"] = path.suffix.lower()

    # --- Read first 64 bytes for magic bytes check ---
    try:
        with open(file_path, "rb") as f:
            header = f.read(64)
        info["magic_hex"] = header[:8].hex()

        # MP4/MOV containers start with ftyp box
        if b"ftyp" in header[:12]:
            brand = header[8:12].decode("ascii", errors="ignore").strip()
            info["container_brand"] = brand
            # Some AI tools produce non-standard brands
            if brand.lower() in ("avc1", "iso2", "isom"):
                pass  # normal
            elif brand == "":
                flags.append("Empty container brand — unusual")
        
        # Check for EXIF-style AI tool markers in first 2KB
        with open(file_path, "rb") as f:
            sample = f.read(2048).lower()
        for creator in _SUSPICIOUS_CREATORS:
            if creator.encode() in sample:
                flags.append(f"AI tool signature found: '{creator}'")
                info["detected_creator"] = creator

    except Exception as e:
        info["metadata_read_error"] = str(e)

    # --- Heuristic: very small file for claimed video ---
    if info["extension"] in (".mp4", ".mov", ".webm", ".avi") and size_mb < 0.1:
        flags.append("Unusually small video file")

    # --- Score ---
    score = min(100, len(flags) * 35)

    return {
        "score": score,
        "flags": flags,
        "info": info,
    }
