# TruthLens — AI Deepfake Detector

Detect AI-generated videos and deepfakes using a multi-model forensic pipeline.

```
Upload video/image
      ↓
FastAPI backend
      ↓
┌─────────────────────────────────────┐
│  Frame extraction  (OpenCV)         │
│  EfficientNet-B4   (fake prob)      │
│  Face forensics    (DeepFace)       │
│  Temporal analysis (optical flow)   │
│  Metadata scan     (file headers)   │
│  Ensemble scorer   (weighted avg)   │
└─────────────────────────────────────┘
      ↓
Verdict: REAL / AI_GENERATED / LIKELY_AI / INCONCLUSIVE
```

## Project Structure

```
├── frontend/   Next.js 15 frontend
└── backend/    FastAPI + Celery backend
```

## Quick Start (Local)

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS/Linux
pip install -r requirements.txt
python run.py
# API → http://localhost:8000
# Docs → http://localhost:8000/docs
```

### Frontend
```bash
cd frontend
npm install
npm run dev
# App → http://localhost:3000
```

### Job Queue (optional, for large files >50MB)
```bash
# Requires Redis running locally
# Windows: use Docker  →  docker run -p 6379:6379 redis
cd backend
venv\Scripts\activate
celery -A app.worker worker --loglevel=info --concurrency=2
```

## Deployment

### Backend → Railway
1. Create a new Railway project
2. Connect this repo, set root to `backend/`
3. Add a Redis plugin in Railway dashboard
4. Set environment variables (see `backend/.env.production.example`)
5. Railway auto-deploys on push

### Frontend → Vercel
1. Import repo into Vercel, set root to `deepfake-detector/`
2. Add environment variable:
   ```
   NEXT_PUBLIC_API_URL = https://your-backend.railway.app
   ```
3. Deploy

## Upgrading to a Fine-Tuned Model

Replace the model loader in `backend/app/models/efficientnet_detector.py`:

```python
model = timm.create_model("efficientnet_b4", pretrained=False, num_classes=2)
ckpt  = torch.load("checkpoints/ff_plus_plus_b4.pth", map_location=device)
model.load_state_dict(ckpt["model_state_dict"])
```

Recommended training dataset: [FaceForensics++](https://github.com/ondyari/FaceForensics)

## API Endpoints

| Method | Path                        | Description                  |
|--------|-----------------------------|------------------------------|
| GET    | /health                     | Liveness probe               |
| POST   | /analyze                    | Sync analysis (≤50MB)        |
| POST   | /analyze/async              | Submit async job (any size)  |
| GET    | /analyze/status/{job_id}    | Poll async job status        |
| GET    | /docs                       | Swagger UI                   |
