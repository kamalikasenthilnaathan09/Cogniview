from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
import hashlib
import re
import secrets
import time
from typing import Deque, Dict, Tuple
import uuid

from fastapi import HTTPException, Request
import jwt
from jwt.exceptions import InvalidTokenError
from pwdlib import PasswordHash

from app.core.config import settings

password_hasher = PasswordHash.recommended()

_UPPER_RE = re.compile(r"[A-Z]")
_LOWER_RE = re.compile(r"[a-z]")
_DIGIT_RE = re.compile(r"\d")
_SPECIAL_RE = re.compile(r"[^A-Za-z0-9]")


def hash_password(plain_password: str) -> str:
    """Hash a password using Argon2id."""
    return password_hasher.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against an Argon2id hash."""
    return password_hasher.verify(plain_password, hashed_password)


def validate_password_strength(password: str) -> Tuple[bool, str]:
    """Enforce reasonable password strength rules."""
    if len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if len(password) > 128:
        return False, "Password must be 128 characters or fewer."
    if not _UPPER_RE.search(password):
        return False, "Password must include at least one uppercase letter."
    if not _LOWER_RE.search(password):
        return False, "Password must include at least one lowercase letter."
    if not _DIGIT_RE.search(password):
        return False, "Password must include at least one number."
    if not _SPECIAL_RE.search(password):
        return False, "Password must include at least one special character."
    return True, ""


def create_access_token(
    *,
    user_id: int,
    token_version: int,
    remember_me: bool = False,
    expires_delta: timedelta | None = None,
) -> Tuple[str, int]:
    """Create a signed JWT access token and return (token, expires_in_seconds)."""
    now = datetime.now(timezone.utc)
    if expires_delta is None:
        expires_delta = (
            timedelta(days=settings.REMEMBER_ME_EXPIRE_DAYS)
            if remember_me
            else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        )

    expire_at = now + expires_delta
    payload = {
        "sub": str(user_id),
        "tv": token_version,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int(expire_at.timestamp()),
        "jti": uuid.uuid4().hex,
    }
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, int(expires_delta.total_seconds())


def decode_access_token(token: str) -> dict:
    """Verify and decode a JWT access token."""
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc

    if payload.get("type") != "access" or not payload.get("sub"):
        raise HTTPException(
            status_code=401,
            detail="Invalid authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return payload


def generate_reset_token() -> Tuple[str, str]:
    """Generate a cryptographically secure reset token and its SHA-256 hash."""
    raw_token = secrets.token_urlsafe(32)
    return raw_token, hash_reset_token(raw_token)


def hash_reset_token(raw_token: str) -> str:
    """Compute SHA-256 hex digest for storing or looking up password reset tokens."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


class SlidingWindowRateLimiter:
    """Simple in-memory rate limiter for authentication endpoints."""

    def __init__(self, max_requests: int = 20, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self.enabled: bool = True

    def check(self, request: Request, scope: str) -> None:
        if not self.enabled:
            return
        client_host = request.client.host if request.client else "unknown"
        key = f"{scope}:{client_host}"
        now = time.monotonic()
        cutoff = now - self.window_seconds
        bucket = self._hits[key]

        while bucket and bucket[0] < cutoff:
            bucket.popleft()

        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=429,
                detail="Too many authentication attempts. Please wait a minute and try again.",
            )
        bucket.append(now)


auth_rate_limiter = SlidingWindowRateLimiter(max_requests=25, window_seconds=60)
