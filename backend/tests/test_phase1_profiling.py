from io import BytesIO
import json
from types import SimpleNamespace

from docx import Document
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.db.database import Base, get_db
from app.db.models import CandidateProfile, IntegrityEvent, InterviewSession
from app.main import app
from app.services import gemini_service


@pytest.fixture()
def test_db_session(tmp_path):
    db_file = tmp_path / "test_cogniview.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestingSessionLocal
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_existing_health_and_root_endpoints(test_db_session):
    with TestClient(app) as client:
        root = client.get("/")
        assert root.status_code == 200
        assert root.json() == {"message": "Welcome to Cogniview API"}

        health = client.get("/health")
        assert health.status_code == 200
        assert health.json() == {"status": "healthy", "application": "Cogniview"}


def test_existing_resume_parser_preserved(test_db_session):
    doc = Document()
    doc.add_paragraph("Taylor Kim - Backend Intern")
    buf = BytesIO()
    doc.save(buf)

    with TestClient(app) as client:
        res = client.post(
            "/api/resumes/parse",
            files={
                "file": (
                    "resume.docx",
                    buf.getvalue(),
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                )
            },
        )
    assert res.status_code == 200
    body = res.json()
    assert body["success"] is True
    assert body["file_type"] == "docx"
    assert "Taylor Kim" in body["extracted_text"]


def test_extract_and_get_candidate_profile_with_mocked_gemini(monkeypatch, test_db_session):
    mock_payload = {
        "candidate_name": "Jordan Rivera",
        "headline": "Full-Stack Developer",
        "experience_level": "Junior",
        "years_of_experience": 2.0,
        "skills": ["Python", "FastAPI", "React"],
        "projects": ["Cogniview Interview Platform"],
        "education": ["B.S. Computer Science"],
        "suggested_focus_areas": ["FastAPI REST Design", "React State Management"],
        "summary": "Full-Stack Developer with 2 years of experience building Python and React applications.",
    }

    class FakeModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text=json.dumps(mock_payload))

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=FakeModels()),
    )

    with TestClient(app) as client:
        res = client.post(
            "/api/profiles/extract",
            json={
                "resume_text": "Jordan Rivera. Full-Stack Developer with 2 years of experience in Python, FastAPI, and React.",
                "filename": "jordan_resume.pdf",
                "file_type": "pdf",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["success"] is True
        assert data["profile_id"] >= 1
        assert data["profile"]["candidate_name"] == "Jordan Rivera"
        assert data["profile"]["skills"] == ["Python", "FastAPI", "React"]
        assert data["source_filename"] == "jordan_resume.pdf"

        fetched = client.get(f"/api/profiles/{data['profile_id']}")
        assert fetched.status_code == 200
        assert fetched.json()["profile"]["summary"] == mock_payload["summary"]

        missing = client.get("/api/profiles/99999")
        assert missing.status_code == 404


def test_missing_api_key_returns_503(monkeypatch, test_db_session):
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    with TestClient(app) as client:
        res = client.post(
            "/api/profiles/extract",
            json={"resume_text": "Sample resume text with enough characters for validation."},
        )
    assert res.status_code == 503
    assert "GEMINI_API_KEY" in res.json()["detail"]


def test_gemini_quota_and_invalid_json_handled_gracefully(monkeypatch, test_db_session):
    class QuotaModels:
        def generate_content(self, **_kwargs):
            raise genai_errors.APIError(429, {"error": {"message": "RESOURCE_EXHAUSTED"}})

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=QuotaModels()),
    )

    with TestClient(app) as client:
        quota_res = client.post(
            "/api/profiles/extract",
            json={"resume_text": "Sample resume text with enough characters for validation."},
        )
    assert quota_res.status_code == 429
    assert "quota" in quota_res.json()["detail"].lower()

    class InvalidJsonModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text="{not valid json")

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=InvalidJsonModels()),
    )

    with TestClient(app) as client:
        bad_res = client.post(
            "/api/profiles/extract",
            json={"resume_text": "Sample resume text with enough characters for validation."},
        )
    assert bad_res.status_code == 502
    assert "invalid profile format" in bad_res.json()["detail"].lower()


def test_sqlalchemy_models_relationships_and_timestamps(test_db_session):
    db = test_db_session()
    try:
        profile = CandidateProfile(
            candidate_name="Alex Candidate",
            experience_level="Entry-Level / Intern",
            summary="CS student with Python and SQLite project experience.",
        )
        db.add(profile)
        db.flush()

        session = InterviewSession(
            candidate_profile_id=profile.id,
            target_role="Backend Intern",
            mode="chatbot_code",
            status="created",
        )
        db.add(session)
        db.flush()

        event = IntegrityEvent(
            session_id=session.id,
            event_type="tab_switch",
            details="Window lost focus",
        )
        db.add(event)
        db.commit()
        db.refresh(profile)

        assert profile.created_at is not None
        assert len(profile.interview_sessions) == 1
        assert profile.interview_sessions[0].target_role == "Backend Intern"
        assert len(profile.interview_sessions[0].integrity_events) == 1
        assert profile.interview_sessions[0].integrity_events[0].occurred_at is not None
    finally:
        db.close()
