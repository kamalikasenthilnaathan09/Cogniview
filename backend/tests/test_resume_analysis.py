from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import auth_rate_limiter, create_access_token, hash_password
from app.db.database import Base, get_db
from app.db.models import CandidateProfile, User
from app.main import app
from app.routers import resume as resume_router
from app.schemas.resume import ResumeAnalysisResult, ResumeAnalysisSectionFeedback
from app.services.gemini_service import GeminiServiceError


@pytest.fixture()
def resume_analysis_db(tmp_path):
    db_file = tmp_path / "test_resume_analysis.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    auth_rate_limiter.enabled = False

    db = TestingSessionLocal()
    user = User(
        full_name="Aarav Mehta",
        email="aarav@example.com",
        hashed_password=hash_password("StrongPass1!"),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token, _ = create_access_token(user_id=user.id, token_version=user.token_version)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield {"session_factory": TestingSessionLocal, "token": token}
    finally:
        app.dependency_overrides.clear()
        auth_rate_limiter.enabled = True
        engine.dispose()


def _sample_analysis_result() -> ResumeAnalysisResult:
    return ResumeAnalysisResult(
        overall_score=78,
        scoring_explanation=(
            "The resume clearly lists core technical skills and two academic projects, "
            "but lacks quantified outcomes and a tailored professional summary."
        ),
        strengths=[
            "Clear Python, FastAPI, and React technical stack",
            "Structured project descriptions with concrete technologies used",
        ],
        weaknesses_and_missing=[
            "No measurable impact or performance metrics in project bullets",
            "Missing a dedicated professional summary at the top",
        ],
        section_evaluations=[
            ResumeAnalysisSectionFeedback(
                section_name="Professional Summary Quality",
                rating="Missing",
                observations="No summary or objective section was found in the extracted text.",
                recommendation="Add a concise 2-3 sentence summary highlighting your target role and core stack.",
                example_wording="Computer Science graduate experienced in [primary stack] seeking a [target role] role.",
            ),
            ResumeAnalysisSectionFeedback(
                section_name="Skills Presentation & Relevance",
                rating="Strong",
                observations="Skills are grouped cleanly into languages and frameworks.",
                recommendation="Keep skills ordered by relevance to your target role.",
                example_wording=None,
            ),
            ResumeAnalysisSectionFeedback(
                section_name="Project & Experience Descriptions",
                rating="Needs Improvement",
                observations="Bullets describe responsibilities but do not include measurable outcomes.",
                recommendation="Add verified metrics such as latency reduction or user count where applicable.",
                example_wording="Built a FastAPI service handling [X] requests/day and reducing response time by [Y]%.",
            ),
            ResumeAnalysisSectionFeedback(
                section_name="Education & Certification Presentation",
                rating="Good",
                observations="Degree and graduation year are clearly stated.",
                recommendation="Include relevant coursework or verified certifications if applicable.",
                example_wording=None,
            ),
            ResumeAnalysisSectionFeedback(
                section_name="Grammar, Spelling & Clarity",
                rating="Strong",
                observations="Text is clear, concise, and free of obvious spelling errors.",
                recommendation="Use consistent past-tense action verbs for completed projects.",
                example_wording=None,
            ),
            ResumeAnalysisSectionFeedback(
                section_name="Formatting & ATS-Readability",
                rating="Good",
                observations="Extracted text follows a logical top-to-bottom section order.",
                recommendation="Avoid multi-column layouts or decorative symbols that can scramble plain-text extraction.",
                example_wording=None,
            ),
        ],
        improvement_recommendations=[
            "Add a 2-3 line professional summary tailored to your target engineering role.",
            "Quantify project outcomes using verified numbers (e.g., [X]% faster, [N] users).",
        ],
        fact_confirmation_note=(
            "Before applying any suggested wording or adding metrics, confirm that every date, "
            "skill, and numerical result accurately reflects your actual experience."
        ),
    )


def test_analyze_resume_requires_authentication(resume_analysis_db):
    with TestClient(app) as client:
        res = client.post(
            "/api/resumes/analyze",
            json={
                "resume_text": "Aarav Mehta - Software Engineer skilled in Python, FastAPI, and React.",
                "filename": "aarav_resume.pdf",
                "file_type": "pdf",
            },
        )
        assert res.status_code == 401


def test_analyze_resume_success_without_creating_duplicate_profiles(resume_analysis_db, monkeypatch):
    monkeypatch.setattr(
        resume_router,
        "analyze_resume_quality",
        lambda resume_text: _sample_analysis_result(),
    )

    token = resume_analysis_db["token"]
    SessionLocal = resume_analysis_db["session_factory"]

    with TestClient(app) as client:
        res = client.post(
            "/api/resumes/analyze",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "resume_text": (
                    "Aarav Mehta\nSkills: Python, FastAPI, React, SQLite\n"
                    "Projects: Cogniview AI Interview Platform\nEducation: B.Tech Computer Science"
                ),
                "filename": "aarav_resume.pdf",
                "file_type": "pdf",
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is True
        assert body["filename"] == "aarav_resume.pdf"
        assert body["file_type"] == "pdf"
        assert body["analysis"]["overall_score"] == 78
        assert len(body["analysis"]["section_evaluations"]) == 6
        assert len(body["analysis"]["strengths"]) == 2
        assert len(body["analysis"]["weaknesses_and_missing"]) == 2
        assert "confirm" in body["analysis"]["fact_confirmation_note"].lower()

    db = SessionLocal()
    try:
        profile_count = db.query(CandidateProfile).count()
        assert profile_count == 0
    finally:
        db.close()


def test_analyze_resume_rejects_short_text(resume_analysis_db):
    token = resume_analysis_db["token"]
    with TestClient(app) as client:
        res = client.post(
            "/api/resumes/analyze",
            headers={"Authorization": f"Bearer {token}"},
            json={"resume_text": "Too short"},
        )
        assert res.status_code == 422


def test_analyze_resume_handles_gemini_quota_and_invalid_json(resume_analysis_db, monkeypatch):
    token = resume_analysis_db["token"]

    def raise_quota(_text):
        raise GeminiServiceError(429, "Gemini API rate limit exceeded. Please try again later.")

    monkeypatch.setattr(resume_router, "analyze_resume_quality", raise_quota)
    with TestClient(app) as client:
        res = client.post(
            "/api/resumes/analyze",
            headers={"Authorization": f"Bearer {token}"},
            json={"resume_text": "Aarav Mehta - Software Engineer experienced in Python and FastAPI APIs."},
        )
        assert res.status_code == 429
        assert "rate limit" in res.json()["detail"].lower()

    def raise_invalid_json(_text):
        raise GeminiServiceError(502, "Gemini returned an invalid JSON response.")

    monkeypatch.setattr(resume_router, "analyze_resume_quality", raise_invalid_json)
    with TestClient(app) as client:
        res = client.post(
            "/api/resumes/analyze",
            headers={"Authorization": f"Bearer {token}"},
            json={"resume_text": "Aarav Mehta - Software Engineer experienced in Python and FastAPI APIs."},
        )
        assert res.status_code == 502
        assert "invalid json" in res.json()["detail"].lower()
