"""
Ensemble scorer — combines all sub-model outputs into a final verdict.

Weights are tuned for the current pipeline.  Adjust as you add better models.
"""
from dataclasses import dataclass


# ---------------------------------------------------------------------------
# Weights for each signal (must sum to 1.0)
# ---------------------------------------------------------------------------
WEIGHTS = {
    "efficientnet": 0.40,   # frame-level CNN
    "face":         0.25,   # facial forensics
    "temporal":     0.20,   # inter-frame consistency
    "metadata":     0.15,   # file metadata heuristics
}

# Verdict thresholds (fake_probability)
THRESHOLD_AI         = 0.70   # >= this → AI_GENERATED
THRESHOLD_LIKELY_AI  = 0.50   # >= this → LIKELY_AI
THRESHOLD_REAL       = 0.35   # <= this → REAL
# between REAL and LIKELY_AI → INCONCLUSIVE


@dataclass
class EnsembleInput:
    efficientnet_fake_prob: float   # 0-1
    face_artifact_score:    float   # 0-1
    temporal_artifact_score: float  # 0-1
    metadata_score:         float   # 0-100 (normalised internally)


def compute_verdict(inp: EnsembleInput) -> dict:
    """
    Combine sub-scores into a final verdict.

    Returns:
        {
          "verdict": "REAL" | "AI_GENERATED" | "LIKELY_AI" | "INCONCLUSIVE",
          "confidence": int,          # 0-100
          "fake_probability": float,  # 0-1 weighted score
          "signal_scores": {          # individual normalised scores
              "efficientnet": float,
              "face": float,
              "temporal": float,
              "metadata": float,
          }
        }
    """
    meta_norm = inp.metadata_score / 100.0  # normalise 0-100 → 0-1

    signals = {
        "efficientnet": float(inp.efficientnet_fake_prob),
        "face":         float(inp.face_artifact_score),
        "temporal":     float(inp.temporal_artifact_score),
        "metadata":     float(meta_norm),
    }

    # Weighted average
    fake_prob = sum(signals[k] * WEIGHTS[k] for k in WEIGHTS)
    fake_prob = round(float(fake_prob), 4)

    # Verdict
    if fake_prob >= THRESHOLD_AI:
        verdict = "AI_GENERATED"
        confidence = int(50 + (fake_prob - THRESHOLD_AI) / (1.0 - THRESHOLD_AI) * 50)
    elif fake_prob >= THRESHOLD_LIKELY_AI:
        verdict = "LIKELY_AI"
        confidence = int(50 + (fake_prob - THRESHOLD_LIKELY_AI) / (THRESHOLD_AI - THRESHOLD_LIKELY_AI) * 30)
    elif fake_prob <= THRESHOLD_REAL:
        verdict = "REAL"
        confidence = int(50 + (THRESHOLD_REAL - fake_prob) / THRESHOLD_REAL * 50)
    else:
        verdict = "INCONCLUSIVE"
        confidence = int(40 + abs(fake_prob - 0.425) * 20)

    confidence = max(10, min(99, confidence))

    return {
        "verdict": verdict,
        "confidence": confidence,
        "fake_probability": fake_prob,
        "signal_scores": {k: round(v, 4) for k, v in signals.items()},
    }
