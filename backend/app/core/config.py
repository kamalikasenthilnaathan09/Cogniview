import os
from pathlib import Path
import secrets
from typing import List

from dotenv import load_dotenv

# backend/ directory (two levels up from backend/app/core/config.py)
BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")


DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://cogniview-sand.vercel.app",
]


def _parse_cors_origins(raw_value: str) -> List[str]:
    origins = [
        origin.strip().rstrip("/")
        for origin in raw_value.split(",")
        if origin.strip() and origin.strip() != "*"
    ]
    merged: List[str] = []
    for origin in origins or DEFAULT_CORS_ORIGINS:
        if origin not in merged:
            merged.append(origin)
    for required_origin in DEFAULT_CORS_ORIGINS:
        if required_origin not in merged:
            merged.append(required_origin)
    return merged


# Process-local fallback for development/testing if JWT_SECRET_KEY is not set in .env
_DEV_FALLBACK_JWT_SECRET = secrets.token_urlsafe(48)


class Settings:
    """Centralized application settings loaded from environment variables."""

    APP_NAME: str = os.getenv("APP_NAME", "Cogniview API")
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        f"sqlite:///{(BASE_DIR / 'cogniview.db').as_posix()}",
    )
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
    CORS_ORIGINS: List[str] = _parse_cors_origins(
        os.getenv("CORS_ORIGINS", ",".join(DEFAULT_CORS_ORIGINS))
    )

    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "").strip() or _DEV_FALLBACK_JWT_SECRET
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256").strip()
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
    REMEMBER_ME_EXPIRE_DAYS: int = int(os.getenv("REMEMBER_ME_EXPIRE_DAYS", "14"))
    PASSWORD_RESET_EXPIRE_MINUTES: int = int(os.getenv("PASSWORD_RESET_EXPIRE_MINUTES", "30"))


settings = Settings()
