from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.db.database import Base


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Registered Cogniview candidate account."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    headline = Column(String(255), nullable=True)
    target_role = Column(String(255), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    token_version = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now)

    candidate_profiles = relationship(
        "CandidateProfile",
        back_populates="user",
    )
    interview_sessions = relationship(
        "InterviewSession",
        back_populates="user",
    )
    password_reset_tokens = relationship(
        "PasswordResetToken",
        back_populates="user",
        cascade="all, delete-orphan",
    )


class PasswordResetToken(Base):
    """Short-lived, single-use password reset token stored as a SHA-256 hash."""

    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    token_hash = Column(String(128), unique=True, index=True, nullable=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)

    user = relationship("User", back_populates="password_reset_tokens")


class CandidateProfile(Base):
    """Structured candidate profile extracted from an uploaded resume."""

    __tablename__ = "candidate_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    candidate_name = Column(String(255), nullable=True)
    headline = Column(String(255), nullable=True)
    experience_level = Column(String(64), nullable=False, default="Not Specified")
    years_of_experience = Column(Float, nullable=True)
    skills_json = Column(Text, nullable=False, default="[]")
    projects_json = Column(Text, nullable=False, default="[]")
    education_json = Column(Text, nullable=False, default="[]")
    focus_areas_json = Column(Text, nullable=False, default="[]")
    summary = Column(Text, nullable=False)
    source_filename = Column(String(255), nullable=True)
    source_file_type = Column(String(16), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now)

    user = relationship("User", back_populates="candidate_profiles")
    interview_sessions = relationship(
        "InterviewSession",
        back_populates="candidate_profile",
        cascade="all, delete-orphan",
    )


class InterviewSession(Base):
    """Represents a configured interview session linked to a candidate profile."""

    __tablename__ = "interview_sessions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    candidate_profile_id = Column(
        Integer,
        ForeignKey("candidate_profiles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    target_role = Column(String(255), nullable=True)
    experience_level = Column(String(64), nullable=False, default="Not Specified")
    mode = Column(String(64), nullable=False, default="pending")
    difficulty = Column(String(32), nullable=False, default="Intermediate")
    duration_minutes = Column(Integer, nullable=False, default=30)
    question_count = Column(Integer, nullable=False, default=5)
    programming_language = Column(String(32), nullable=True)
    topics_json = Column(Text, nullable=False, default="[]")
    status = Column(String(32), nullable=False, default="configured")
    current_question_order = Column(Integer, nullable=False, default=1)
    follow_ups_used = Column(Integer, nullable=False, default=0)
    overall_score = Column(Float, nullable=True)
    evaluation_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now)

    user = relationship("User", back_populates="interview_sessions")
    candidate_profile = relationship("CandidateProfile", back_populates="interview_sessions")
    questions = relationship(
        "InterviewQuestion",
        back_populates="session",
        order_by="InterviewQuestion.display_order",
        cascade="all, delete-orphan",
    )
    turns = relationship(
        "InterviewTurn",
        back_populates="session",
        order_by="InterviewTurn.id",
        cascade="all, delete-orphan",
    )
    integrity_events = relationship(
        "IntegrityEvent",
        back_populates="session",
        cascade="all, delete-orphan",
    )


class InterviewQuestion(Base):
    """Persisted AI-generated question for an interview session."""

    __tablename__ = "interview_questions"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(
        Integer,
        ForeignKey("interview_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    question_text = Column(Text, nullable=False)
    question_type = Column(String(32), nullable=False)
    difficulty = Column(String(32), nullable=False)
    topic = Column(String(128), nullable=False)
    display_order = Column(Integer, nullable=False)
    mcq_choices_json = Column(Text, nullable=True)
    coding_test_cases_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)

    session = relationship("InterviewSession", back_populates="questions")


class InterviewTurn(Base):
    """Stores conversational turns (AI messages and candidate answers) for a live session."""

    __tablename__ = "interview_turns"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(
        Integer,
        ForeignKey("interview_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    question_id = Column(
        Integer,
        ForeignKey("interview_questions.id", ondelete="SET NULL"),
        nullable=True,
    )
    speaker = Column(String(16), nullable=False)
    message_text = Column(Text, nullable=False)
    turn_type = Column(String(32), nullable=False)
    question_order = Column(Integer, nullable=False, default=1)
    is_follow_up = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)

    session = relationship("InterviewSession", back_populates="turns")


class IntegrityEvent(Base):
    """Logs transparent, advisory integrity events during an interview session."""

    __tablename__ = "integrity_events"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(
        Integer,
        ForeignKey("interview_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    event_type = Column(String(64), nullable=False)
    details = Column(Text, nullable=True)
    occurred_at = Column(DateTime(timezone=True), nullable=False, default=_utc_now)

    session = relationship("InterviewSession", back_populates="integrity_events")
