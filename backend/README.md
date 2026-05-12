# TruthLens — Backend API

FastAPI backend for deepfake and AI-generated media detection.

## Quick Start

```bash
# 1. Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate        # Windows
# source venv/bin/activate   # macOS/Linux

# 2. Install dependencies
pip install -r requirements.txt

# 3. Start the server
python run.py
```

API is now live at **http://localhost:8000**
Interactive docs at **http://localhost:8000/docs**

## Endpoints

| Method | Path       | Description                        |
|--------|------------|------------------------------------|
| GET    | /health    | Liveness probe                     |
| POST   | /analyze   | Upload video/image for analysis    |
| GET    | /docs      | Swagger UI                         |

## Analysis Pipeline

```
Upload → Frame Extraction (OpenCV)
       → EfficientNet-B4 (frame-level fake probability)
       → Face Forensics  (DeepFace landmark + emotion analysis)
       → Temporal Analysis (optical flow, flicker detection)
       → Metadata Scan   (file header, container brand)
       → Ensemble Scorer (weighted average → verdict)
```

## Upgrading to a Fine-Tuned Model

Replace the model loading in `app/models/efficientnet_detector.py`:

```python
# Load your fine-tuned checkpoint
model = timm.create_model("efficientnet_b4", pretrained=False, num_classes=2)
checkpoint = torch.load("checkpoints/ff_plus_plus_b4.pth", map_location=device)
model.load_state_dict(checkpoint["model_state_dict"])
```

Recommended dataset: [FaceForensics++](https://github.com/ondyari/FaceForensics)

## Environment Variables

See `.env.example` for all options.
