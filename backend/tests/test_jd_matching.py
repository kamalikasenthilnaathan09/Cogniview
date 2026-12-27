import json
from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import auth_rate_limiter, create_access_token, hash_password
from app.db.database import Base, get_db
from app.db.models import CandidateProfile, User
from app.main import app
from app.routers import jd as jd_router
from app.schemas.jd import JobMatchResult
from app.services import gemini_service
from app.services.gemini_service import GeminiServiceError


@pytest.fixture()
def jd_test_db(tmp_path):
    db_file = tmp_path / "test_jd_matching.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    auth_rate_limiter.enabled = False

    db = TestingSessionLocal()
    user_a = User(
        full_name="Aarav Mehta",
        email="aarav.jd@example.com",
        hashed_password=hash_password("StrongPass1!"),
        is_active=True,
    )
    user_b = User(
        full_name="Priya Nair",
        email="priya.jd@example.com",
        hashed_password=hash_password("StrongPass1!"),
        is_active=True,
    )
    db.add_all([user_a, user_b])
    db.commit()
    db.refresh(user_a)
    db.refresh(user_b)

    profile_a = CandidateProfile(
        user_id=user_a.id,
        candidate_name="Aarav Mehta",
        headline="Full-Stack Python & React Developer",
        experience_level="Entry-Level / Intern",
        years_of_experience=1.0,
        skills_json=json.dumps(["Python", "FastAPI", "React", "SQLite", "Git"]),
        projects_json=json.dumps(["Cogniview AI Interview Platform"]),
        education_json=json.dumps(["B.Tech in Computer Science, 2025"]),
        focus_areas_json=json.dumps(["REST APIs", "System Design"]),
        summary="Computer Science graduate experienced in Python, FastAPI, and React.",
        source_filename="aarav.pdf",
        source_file_type="pdf",
    )
    db.add(profile_a)
    db.commit()
    db.refresh(profile_a)

    token_a, _ = create_access_token(user_id=user_a.id, token_version=user_a.token_version)
    token_b, _ = create_access_token(user_id=user_b.id, token_version=user_b.token_version)
    profile_a_id = profile_a.id
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield {
            "token_a": token_a,
            "token_b": token_b,
            "profile_a_id": profile_a_id,
        }
    finally:
        app.dependency_overrides.clear()
        auth_rate_limiter.enabled = True
        engine.dispose()


def _sample_jd_match_result() -> JobMatchResult:
    return JobMatchResult(
        match_score=81,
        match_score_explanation=(
            "Your saved profile matches core backend and frontend requirements (Python, FastAPI, React), "
            "while Docker and PostgreSQL are listed as required in the job description and not present in your profile."
        ),
        matching_skills=["Python", "FastAPI", "React", "Git"],
        missing_required_skills=["Docker", "PostgreSQL"],
        partially_matching_skills=["SQLite (related to relational SQL databases)"],
        experience_compatibility=(
            "Your Entry-Level / Intern profile (1 year) aligns with the junior backend intern role."
        ),
        education_compatibility=(
            "Your B.Tech in Computer Science meets the Computer Science degree requirement."
        ),
        candidate_strengths=[
            "Hands-on FastAPI and React project experience demonstrated in Cogniview.",
            "Relevant Computer Science academic background.",
        ],
        identified_gaps=[
            "Containerization with Docker is not listed in your saved profile.",
            "Production PostgreSQL experience is not specified in your saved profile.",
        ],
        resume_improvement_suggestions=[
            "Highlight REST API architecture and testing details in your Cogniview project bullet.",
            "If you have used SQL or deployment tools, confirm and add only verified skills to your profile.",
        ],
        interview_preparation_topics=[
            "FastAPI dependency injection and Pydantic validation",
            "Relational database indexing and SQL query optimization",
            "Docker container basics for Python web services",
        ],
        disclaimer=(
            "This score is an AI-generated estimate based on your saved profile and the provided job description. "
            "It is not an official employer ATS score or a guarantee of interview selection."
        ),
    )


def test_match_job_description_success(jd_test_db, monkeypatch):
    monkeypatch.setattr(
        jd_router,
        "analyze_job_match",
        lambda profile, **kwargs: _sample_jd_match_result(),
    )

    with TestClient(app) as client:
        res = client.post(
            "/api/jd/match",
            headers={"Authorization": f"Bearer {jd_test_db['token_a']}"},
            json={
                "job_title": "Backend Engineering Intern",
                "company_name": "Acme Tech",
                "job_description": (
                    "Seeking a Backend Engineering Intern with Python, FastAPI, React, Docker, and PostgreSQL experience."
                ),
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is True
        assert body["profile_id"] == jd_test_db["profile_a_id"]
        assert body["candidate_name"] == "Aarav Mehta"
        assert body["job_title"] == "Backend Engineering Intern"
        assert body["company_name"] == "Acme Tech"
        match = body["match"]
        assert match["match_score"] == 81
        assert "Python" in match["matching_skills"]
        assert "Docker" in match["missing_required_skills"]
        assert len(match["partially_matching_skills"]) == 1
        assert match["experience_compatibility"]
        assert match["education_compatibility"]
        assert len(match["candidate_strengths"]) == 2
        assert len(match["identified_gaps"]) == 2
        assert len(match["resume_improvement_suggestions"]) == 2
        assert len(match["interview_preparation_topics"]) == 3
        assert "not an official employer ats score" in match["disclaimer"].lower()


def test_match_job_description_requires_authentication(jd_test_db):
    with TestClient(app) as client:
        res = client.post(
            "/api/jd/match",
            json={
                "job_description": "Looking for a Python and FastAPI developer to build REST APIs."
            },
        )
        assert res.status_code == 401


def test_match_job_description_missing_profile_and_ownership(jd_test_db):
    with TestClient(app) as client:
        # User B has no saved profile -> 404 (cannot see User A's profile)
        res_missing = client.post(
            "/api/jd/match",
            headers={"Authorization": f"Bearer {jd_test_db['token_b']}"},
            json={
                "job_description": "Looking for a Python and FastAPI developer to build REST APIs."
            },
        )
        assert res_missing.status_code == 404
        assert "resume analyzer" in res_missing.json()["detail"].lower()

        # User B explicitly passing User A's profile_id -> 403
        res_forbidden = client.post(
            "/api/jd/match",
            headers={"Authorization": f"Bearer {jd_test_db['token_b']}"},
            json={
                "profile_id": jd_test_db["profile_a_id"],
                "job_description": "Looking for a Python and FastAPI developer to build REST APIs.",
            },
        )
        assert res_forbidden.status_code == 403


def test_match_job_description_rejects_empty_or_short_jd(jd_test_db):
    with TestClient(app) as client:
        res_empty = client.post(
            "/api/jd/match",
            headers={"Authorization": f"Bearer {jd_test_db['token_a']}"},
            json={"job_description": "   "},
        )
        assert res_empty.status_code == 422

        res_short = client.post(
            "/api/jd/match",
            headers={"Authorization": f"Bearer {jd_test_db['token_a']}"},
            json={"job_description": "Python developer needed"},
        )
        assert res_short.status_code == 422


def test_match_job_description_handles_gemini_failures_and_malformed_response(jd_test_db, monkeypatch):
    def raise_quota(*_args, **_kwargs):
        raise GeminiServiceError(429, "Gemini API quota exceeded. Please try again later.")

    monkeypatch.setattr(jd_router, "analyze_job_match", raise_quota)
    with TestClient(app) as client:
        res_quota = client.post(
            "/api/jd/match",
            headers={"Authorization": f"Bearer {jd_test_db['token_a']}"},
            json={
                "job_description": "Seeking a Python and FastAPI engineer with React and SQL skills."
            },
        )
        assert res_quota.status_code == 429

    # Restore router reference and mock Gemini client returning malformed JSON
    monkeypatch.setattr(jd_router, "analyze_job_match", gemini_service.analyze_job_match)

    class _FakeModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text="{not-valid-json")

    class _FakeClient:
        models = _FakeModels()

    monkeypatch.setattr(gemini_service, "_get_gemini_client", lambda: _FakeClient())

    with TestClient(app) as client:
        res_malformed = client.post(
            "/api/jd/match",
            headers={"Authorization": f"Bearer {jd_test_db['token_a']}"},
            json={
                "job_description": "Seeking a Python and FastAPI engineer with React and SQL skills."
            },
        )
        assert res_malformed.status_code == 502
        assert "invalid" in res_malformed.json()["detail"].lower()
