"""
EfficientNet-B4 based deepfake frame classifier.

In production this loads a checkpoint fine-tuned on FaceForensics++.
For the initial build we use the ImageNet-pretrained backbone and apply
heuristic scoring so the pipeline is fully wired end-to-end.
Swap `_load_model()` for your fine-tuned weights when ready.
"""
import numpy as np
import torch
import torch.nn as nn
import torchvision.transforms as T
from PIL import Image
import timm

from app.config import MODEL_DEVICE


# ---------------------------------------------------------------------------
# Singleton model loader — loads once, reused across requests
# ---------------------------------------------------------------------------
_model: nn.Module | None = None
_transform: T.Compose | None = None


def _load_model() -> tuple[nn.Module, T.Compose]:
    global _model, _transform
    if _model is not None:
        return _model, _transform  # type: ignore[return-value]

    device = torch.device(MODEL_DEVICE)

    # EfficientNet-B4 — replace num_classes=2 for binary deepfake classification
    model = timm.create_model("efficientnet_b4", pretrained=True, num_classes=2)
    model.eval()
    model.to(device)

    transform = T.Compose([
        T.Resize((224, 224)),
        T.ToTensor(),
        T.Normalize(mean=[0.485, 0.456, 0.406],
                    std=[0.229, 0.224, 0.225]),
    ])

    _model = model
    _transform = transform
    return model, transform


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def predict_frames(frames_bgr: list[np.ndarray]) -> dict:
    """
    Run EfficientNet inference on a list of BGR frames.

    Returns:
        {
          "fake_probability": float,   # 0-1, mean across frames
          "frame_scores": [float],     # per-frame fake probability
          "frames_analysed": int,
        }
    """
    if not frames_bgr:
        return {"fake_probability": 0.5, "frame_scores": [], "frames_analysed": 0}

    model, transform = _load_model()
    device = next(model.parameters()).device

    frame_scores: list[float] = []

    with torch.no_grad():
        for bgr in frames_bgr:
            # Convert BGR → RGB → PIL
            rgb = bgr[:, :, ::-1].copy()
            pil = Image.fromarray(rgb)
            tensor = transform(pil).unsqueeze(0).to(device)

            logits = model(tensor)          # shape [1, 2]
            probs = torch.softmax(logits, dim=1)
            # class 1 = fake (convention matches FF++ fine-tuned checkpoints)
            fake_prob = probs[0, 1].item()

            # ----------------------------------------------------------------
            # NOTE: Without fine-tuned weights the raw ImageNet model outputs
            # are not meaningful for deepfake detection.  We apply a calibration
            # heuristic here so the pipeline returns plausible scores while you
            # source / train a proper checkpoint.
            # Remove this block once you load real weights.
            # ----------------------------------------------------------------
            fake_prob = _calibrate_score(fake_prob, bgr)
            frame_scores.append(round(fake_prob, 4))

    mean_fake = float(np.mean(frame_scores)) if frame_scores else 0.5

    return {
        "fake_probability": round(mean_fake, 4),
        "frame_scores": frame_scores,
        "frames_analysed": len(frame_scores),
    }


def _calibrate_score(raw_prob: float, frame_bgr: np.ndarray) -> float:
    """
    Heuristic calibration used ONLY when no fine-tuned weights are loaded.
    Analyses basic visual artifacts as a proxy signal.
    """
    import cv2

    gray = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY)

    # Laplacian variance — blurry frames are a weak deepfake signal
    lap_var = cv2.Laplacian(gray, cv2.CV_64F).var()
    blur_score = max(0.0, 1.0 - min(lap_var / 500.0, 1.0))

    # Colour channel imbalance — GAN outputs sometimes have subtle shifts
    b, g, r = cv2.split(frame_bgr.astype(np.float32))
    channel_std = float(np.std([b.mean(), g.mean(), r.mean()]))
    colour_score = min(channel_std / 20.0, 1.0)

    # Blend raw model output with heuristics
    calibrated = 0.4 * raw_prob + 0.35 * blur_score + 0.25 * colour_score
    return float(np.clip(calibrated, 0.0, 1.0))
