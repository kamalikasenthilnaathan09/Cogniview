from datetime import datetime, timedelta, timezone
import logging

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import get_current_user
from app.core.security import (
    auth_rate_limiter,
    create_access_token,
    generate_reset_token,
    hash_password,
    hash_reset_token,
    verify_password,
)
from app.db.database import get_db
from app.db.models import PasswordResetToken, User
from app.schemas.auth import (
    AccountUpdateRequest,
    AuthTokenResponse,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    MessageResponse,
    RegisterRequest,
    ResetPasswordRequest,
    UserResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["Authentication"])


def _user_to_response(user: User) -> UserResponse:
    return UserResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        headline=user.headline,
        target_role=user.target_role,
        is_active=user.is_active,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


@router.post("/register", response_model=AuthTokenResponse, status_code=201)
def register_candidate(
    request: Request,
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """Register a new candidate account and issue a JWT access token."""
    auth_rate_limiter.check(request, "register")

    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail="An account with this email address already exists.",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        hashed_password=hash_password(payload.password),
        is_active=True,
        token_version=1,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token, expires_in = create_access_token(
        user_id=user.id,
        token_version=user.token_version,
        remember_me=False,
    )
    return AuthTokenResponse(
        success=True,
        access_token=token,
        expires_in=expires_in,
        remember_me=False,
        user=_user_to_response(user),
    )


@router.post("/login", response_model=AuthTokenResponse)
def login_candidate(
    request: Request,
    payload: LoginRequest,
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """Authenticate a candidate and issue a JWT access token."""
    auth_rate_limiter.check(request, "login")

    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="This account is currently inactive.",
        )

    token, expires_in = create_access_token(
        user_id=user.id,
        token_version=user.token_version,
        remember_me=payload.remember_me,
    )
    return AuthTokenResponse(
        success=True,
        access_token=token,
        expires_in=expires_in,
        remember_me=payload.remember_me,
        user=_user_to_response(user),
    )


@router.post("/logout", response_model=MessageResponse)
def logout_candidate(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Invalidate all existing access tokens for the current user by incrementing token_version."""
    current_user.token_version += 1
    current_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    return MessageResponse(success=True, message="Logged out successfully.")


@router.get("/me", response_model=UserResponse)
def get_current_candidate(
    current_user: User = Depends(get_current_user),
) -> UserResponse:
    """Retrieve the authenticated candidate's account details."""
    return _user_to_response(current_user)


@router.patch("/me", response_model=UserResponse)
def update_current_candidate(
    payload: AccountUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Update permitted account details for the authenticated candidate."""
    fields_set = payload.model_fields_set
    if "full_name" in fields_set and payload.full_name is not None:
        current_user.full_name = payload.full_name
    if "headline" in fields_set:
        current_user.headline = payload.headline
    if "target_role" in fields_set:
        current_user.target_role = payload.target_role

    current_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)
    return _user_to_response(current_user)


@router.post("/change-password", response_model=AuthTokenResponse)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AuthTokenResponse:
    """Verify current password, update hash, invalidate prior tokens, and issue a fresh token."""
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")

    current_user.hashed_password = hash_password(payload.new_password)
    current_user.token_version += 1
    current_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)

    token, expires_in = create_access_token(
        user_id=current_user.id,
        token_version=current_user.token_version,
        remember_me=False,
    )
    return AuthTokenResponse(
        success=True,
        access_token=token,
        expires_in=expires_in,
        remember_me=False,
        user=_user_to_response(current_user),
    )


@router.post("/forgot-password", response_model=MessageResponse)
def request_password_reset(
    request: Request,
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Create a hashed, short-lived password reset token without leaking account existence."""
    auth_rate_limiter.check(request, "forgot_password")

    user = db.query(User).filter(User.email == payload.email).first()
    if user and user.is_active:
        now = datetime.now(timezone.utc)
        # Invalidate any unused prior reset tokens for this user
        (
            db.query(PasswordResetToken)
            .filter(
                PasswordResetToken.user_id == user.id,
                PasswordResetToken.used_at.is_(None),
            )
            .update({"used_at": now})
        )

        _, token_hash = generate_reset_token()
        reset_record = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=now + timedelta(minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES),
        )
        db.add(reset_record)
        db.commit()
        logger.info("Password reset token generated for user_id=%s (email delivery not configured).", user.id)

    return MessageResponse(
        success=True,
        message=(
            "If an account with that email exists, password reset instructions have been prepared. "
            "Note: automated email delivery is not configured in this environment."
        ),
    )


@router.post("/reset-password", response_model=MessageResponse)
def complete_password_reset(
    request: Request,
    payload: ResetPasswordRequest,
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Validate a single-use, non-expired reset token and update the candidate's password."""
    auth_rate_limiter.check(request, "reset_password")

    token_hash = hash_reset_token(payload.token)
    reset_record = (
        db.query(PasswordResetToken)
        .filter(PasswordResetToken.token_hash == token_hash)
        .first()
    )

    now = datetime.now(timezone.utc)
    if not reset_record or reset_record.used_at is not None:
        raise HTTPException(status_code=400, detail="Invalid or already used password reset token.")

    expires_at = reset_record.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= now:
        raise HTTPException(status_code=400, detail="Password reset token has expired.")

    user = db.query(User).filter(User.id == reset_record.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=400, detail="Unable to reset password for this account.")

    user.hashed_password = hash_password(payload.new_password)
    user.token_version += 1
    user.updated_at = now
    reset_record.used_at = now
    db.commit()

    return MessageResponse(
        success=True,
        message="Your password has been reset successfully. Please sign in with your new password.",
    )
