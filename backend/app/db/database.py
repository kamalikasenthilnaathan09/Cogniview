from sqlalchemy import create_engine, text
from sqlalchemy.orm import declarative_base, sessionmaker

from app.core.config import settings

def _normalize_database_url(raw_url: str) -> str:
    """Normalize PostgreSQL URLs to explicitly use the installed psycopg2 driver."""
    if raw_url.startswith("postgres://"):
        return raw_url.replace("postgres://", "postgresql+psycopg2://", 1)
    if raw_url.startswith("postgresql://"):
        return raw_url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return raw_url


DATABASE_URL = _normalize_database_url(settings.DATABASE_URL)

connect_args = (
    {"check_same_thread": False}
    if DATABASE_URL.startswith("sqlite")
    else {}
)

engine = create_engine(DATABASE_URL, connect_args=connect_args, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Yield a SQLAlchemy database session and close it after the request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _ensure_table_columns() -> None:
    """Safely add new columns to existing SQLite tables without deleting data."""
    if not settings.DATABASE_URL.startswith("sqlite"):
        return

    migrations = {
        "candidate_profiles": {
            "user_id": "INTEGER REFERENCES users(id) ON DELETE SET NULL",
        },
        "interview_sessions": {
            "user_id": "INTEGER REFERENCES users(id) ON DELETE SET NULL",
            "experience_level": "VARCHAR(64) NOT NULL DEFAULT 'Not Specified'",
            "difficulty": "VARCHAR(32) NOT NULL DEFAULT 'Intermediate'",
            "duration_minutes": "INTEGER NOT NULL DEFAULT 30",
            "question_count": "INTEGER NOT NULL DEFAULT 5",
            "programming_language": "VARCHAR(32)",
            "topics_json": "TEXT NOT NULL DEFAULT '[]'",
            "current_question_order": "INTEGER NOT NULL DEFAULT 1",
            "follow_ups_used": "INTEGER NOT NULL DEFAULT 0",
            "evaluation_json": "TEXT",
        },
    }

    with engine.begin() as conn:
        for table_name, cols in migrations.items():
            existing = {
                row[1]
                for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
            }
            for col_name, col_def in cols.items():
                if col_name not in existing:
                    conn.execute(
                        text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}")
                    )


def init_db() -> None:
    """Create database tables and apply safe column additions if needed."""
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    _ensure_table_columns()
