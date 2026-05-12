import os
from dotenv import load_dotenv

load_dotenv()

REDIS_URL: str       = os.getenv("REDIS_URL", "redis://localhost:6379/0")
MAX_UPLOAD_MB: int   = int(os.getenv("MAX_UPLOAD_MB", "200"))
TEMP_DIR: str        = os.getenv("TEMP_DIR", "./tmp")
MODEL_DEVICE: str    = os.getenv("MODEL_DEVICE", "cpu")
CORS_ORIGINS: list[str] = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000",
).split(",")

# Rate limiting
RATE_LIMIT_REQUESTS: int = int(os.getenv("RATE_LIMIT_REQUESTS", "10"))
RATE_LIMIT_WINDOW:   int = int(os.getenv("RATE_LIMIT_WINDOW", "60"))

# Environment
ENV: str = os.getenv("ENV", "development")   # "development" | "production"

# Ensure temp directory exists
os.makedirs(TEMP_DIR, exist_ok=True)
