from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.db.database import Base, get_db
from app.db.models import CandidateProfile
from app.main import app


@pytest.fixture()
def seeded_profile_db(tmp_path):
    db_file = tmp_path / "test_phase2_profiles.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    profile = CandidateProfile(
        candidate_name="Jordan Rivera",
        headline="Backend Developer",
        experience_level="Junior",
        years_of_experience=2.0,
        skills_json='["Python", "FastAPI"]',
        projects_json='["Resume Parser"]',
        education_json='["B.S. Computer Science"]',
        focus_areas_json='["REST APIs"]',
        summary="Backend developer experienced in Python and FastAPI.",
        source_filename="jordan.pdf",
        source_file_type="pdf",
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    profile_id = profile.id
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield profile_id
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_patch_candidate_profile_updates_fields_and_persists(seeded_profile_db):
    profile_id = seeded_profile_db
    with TestClient(app) as client:
        res = client.patch(
            f"/api/profiles/{profile_id}",
            json={
                "candidate_name": "Jordan M. Rivera",
                "headline": "Full-Stack AI Engineer",
                "experience_level": "Mid-Level",
                "years_of_experience": 3.5,
                "skills": ["Python", "FastAPI", "React", "  "],
                "projects": ["Cogniview Platform", "RAG Pipeline"],
                "education": ["B.S. Computer Science", "AI Specialization"],
                "suggested_focus_areas": ["System Design", "Async FastAPI"],
                "summary": "Full-Stack AI Engineer building FastAPI and React applications.",
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is True
        assert body["profile_id"] == profile_id
        assert body["updated_at"] is not None
        assert body["profile"]["candidate_name"] == "Jordan M. Rivera"
        assert body["profile"]["experience_level"] == "Mid-Level"
        assert body["profile"]["years_of_experience"] == 3.5
        assert body["profile"]["skills"] == ["Python", "FastAPI", "React"]
        assert body["profile"]["projects"] == ["Cogniview Platform", "RAG Pipeline"]

        fetched = client.get(f"/api/profiles/{profile_id}")
        assert fetched.status_code == 200
        assert fetched.json()["profile"]["headline"] == "Full-Stack AI Engineer"


def test_patch_candidate_profile_validation_errors(seeded_profile_db):
    profile_id = seeded_profile_db
    with TestClient(app) as client:
        bad_years = client.patch(
            f"/api/profiles/{profile_id}",
            json={"years_of_experience": -2},
        )
        assert bad_years.status_code == 422

        bad_level = client.patch(
            f"/api/profiles/{profile_id}",
            json={"experience_level": "Super Senior Guru"},
        )
        assert bad_level.status_code == 422

        bad_summary = client.patch(
            f"/api/profiles/{profile_id}",
            json={"summary": "   "},
        )
        assert bad_summary.status_code == 422


def test_patch_nonexistent_profile_returns_404(seeded_profile_db):
    with TestClient(app) as client:
        res = client.patch(
            "/api/profiles/99999",
            json={"headline": "Updated Headline"},
        )
    assert res.status_code == 404
    assert "not found" in res.json()["detail"].lower()


def test_get_latest_candidate_profile(seeded_profile_db):
    profile_id = seeded_profile_db
    with TestClient(app) as client:
        res = client.get("/api/profiles/latest")
    assert res.status_code == 200
    assert res.json()["profile_id"] == profile_id
