from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

connect_args = (
    {"check_same_thread": False}
    if settings.DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(settings.DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Yield a SQLAlchemy database session and close it after the request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_interview_session_columns() -> None:
    """Add Phase 3A columns to existing SQLite interview_sessions tables if needed."""
    if not settings.DATABASE_URL.startswith("sqlite"):
        return

    new_columns = {
        "experience_level": "VARCHAR(64) NOT NULL DEFAULT 'Not Specified'",
        "difficulty": "VARCHAR(32) NOT NULL DEFAULT 'Intermediate'",
        "duration_minutes": "INTEGER NOT NULL DEFAULT 30",
        "question_count": "INTEGER NOT NULL DEFAULT 5",
        "programming_language": "VARCHAR(32)",
        "topics_json": "TEXT NOT NULL DEFAULT '[]'",
    }

    with engine.begin() as conn:
        existing = {
            row[1]
            for row in conn.execute(text("PRAGMA table_info(interview_sessions)")).fetchall()
        }
        for col_name, col_def in new_columns.items():
            if col_name not in existing:
                conn.execute(
                    text(f"ALTER TABLE interview_sessions ADD COLUMN {col_name} {col_def}")
                )


def init_db() -> None:
    """Create database tables and apply safe column additions if needed."""
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _ensure_interview_session_columns()
