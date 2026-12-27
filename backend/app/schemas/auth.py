from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.core.security import validate_password_strength


def _normalize_email(email: str) -> str:
    return email.strip().lower()


class RegisterRequest(BaseModel):
    """Payload for candidate registration."""

    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def _clean_full_name(cls, value: str) -> str:
        cleaned = " ".join(value.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: EmailStr) -> str:
        return _normalize_email(str(value))

    @field_validator("password")
    @classmethod
    def _check_strength(cls, value: str) -> str:
        ok, message = validate_password_strength(value)
        if not ok:
            raise ValueError(message)
        return value

    @model_validator(mode="after")
    def _check_match(self):
        if self.password != self.confirm_password:
            raise ValueError("Password and confirmation password do not match.")
        return self


class LoginRequest(BaseModel):
    """Payload for candidate login."""

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: EmailStr) -> str:
        return _normalize_email(str(value))


class UserResponse(BaseModel):
    """Publicly safe authenticated candidate representation."""

    id: int
    full_name: str
    email: EmailStr
    headline: Optional[str] = None
    target_role: Optional[str] = None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class AuthTokenResponse(BaseModel):
    """Response returned upon successful registration, login, or token refresh."""

    success: bool
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    remember_me: bool = False
    user: UserResponse


class AccountUpdateRequest(BaseModel):
    """Permitted account profile updates (email changes require verification)."""

    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    headline: Optional[str] = Field(default=None, max_length=255)
    target_role: Optional[str] = Field(default=None, max_length=255)

    @field_validator("full_name")
    @classmethod
    def _clean_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = " ".join(value.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return cleaned

    @field_validator("headline", "target_role")
    @classmethod
    def _clean_optional(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class ChangePasswordRequest(BaseModel):
    """Payload to change the authenticated candidate's password."""

    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _check_strength(cls, value: str) -> str:
        ok, message = validate_password_strength(value)
        if not ok:
            raise ValueError(message)
        return value

    @model_validator(mode="after")
    def _check_match(self):
        if self.new_password != self.confirm_password:
            raise ValueError("New password and confirmation password do not match.")
        if self.current_password == self.new_password:
            raise ValueError("New password must be different from your current password.")
        return self


class ForgotPasswordRequest(BaseModel):
    """Payload to request a password reset."""

    email: EmailStr

    @field_validator("email")
    @classmethod
    def _clean_email(cls, value: EmailStr) -> str:
        return _normalize_email(str(value))


class ResetPasswordRequest(BaseModel):
    """Payload to complete a password reset using a valid reset token."""

    token: str = Field(..., min_length=16, max_length=256)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("new_password")
    @classmethod
    def _check_strength(cls, value: str) -> str:
        ok, message = validate_password_strength(value)
        if not ok:
            raise ValueError(message)
        return value

    @model_validator(mode="after")
    def _check_match(self):
        if self.new_password != self.confirm_password:
            raise ValueError("New password and confirmation password do not match.")
        return self


class MessageResponse(BaseModel):
    """Generic status message response."""

    success: bool
    message: str
