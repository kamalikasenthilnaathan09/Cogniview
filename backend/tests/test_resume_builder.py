from io import BytesIO
import json
from types import SimpleNamespace

from docx import Document
from fastapi.testclient import TestClient
from pypdf import PdfReader
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import auth_rate_limiter, create_access_token, hash_password
from app.db.database import Base, get_db
from app.db.models import CandidateProfile, User
from app.main import app
from app.routers import resume_builder as rb_router
from app.schemas.resume_builder import (
    AtsResumeDocument,
    ResumeEducationItem,
    ResumeExperienceItem,
    ResumeProjectItem,
)
from app.services import gemini_service
from app.services.gemini_service import GeminiServiceError


@pytest.fixture()
def rb_test_db(tmp_path):
    db_file = tmp_path / "test_resume_builder.db"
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
        email="aarav.rb@example.com",
        hashed_password=hash_password("StrongPass1!"),
        is_active=True,
    )
    user_b = User(
        full_name="Priya Nair",
        email="priya.rb@example.com",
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
        skills_json=json.dumps(["Python", "FastAPI", "React", "SQLite"]),
        projects_json=json.dumps(["Cogniview AI Interview Platform"]),
        education_json=json.dumps(["B.Tech in Computer Science, 2025"]),
        focus_areas_json=json.dumps(["REST APIs"]),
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
            "session_factory": TestingSessionLocal,
            "token_a": token_a,
            "token_b": token_b,
            "profile_a_id": profile_a_id,
        }
    finally:
        app.dependency_overrides.clear()
        auth_rate_limiter.enabled = True
        engine.dispose()


def _sample_ats_resume() -> AtsResumeDocument:
    return AtsResumeDocument(
        full_name="Aarav Mehta",
        email="aarav.rb@example.com",
        phone="",
        location="",
        linkedin_or_portfolio="",
        headline="Full-Stack Python & React Developer",
        summary="Computer Science graduate experienced in building FastAPI APIs and React web applications.",
        skills=["Python", "FastAPI", "React", "SQLite"],
        experience=[],
        projects=[
            ResumeProjectItem(
                name="Cogniview AI Interview Platform",
                technologies="Python, FastAPI, React, SQLite",
                bullets=[
                    "Developed structured resume parsing and candidate profiling APIs using FastAPI.",
                    "Built responsive React interfaces integrated with backend REST endpoints.",
                ],
            )
        ],
        education=[
            ResumeEducationItem(
                degree="B.Tech in Computer Science",
                institution="",
                year="2025",
            )
        ],
        certifications=[],
    )


def test_generate_ats_resume_success_without_inventing_or_duplicating(rb_test_db, monkeypatch):
    monkeypatch.setattr(
        rb_router,
        "generate_ats_resume",
        lambda profile, **kwargs: _sample_ats_resume(),
    )

    with TestClient(app) as client:
        res = client.post(
            "/api/resume-builder/generate",
            headers={"Authorization": f"Bearer {rb_test_db['token_a']}"},
            json={"target_role": "Backend Software Engineer"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["success"] is True
        assert body["profile_id"] == rb_test_db["profile_a_id"]
        resume = body["resume"]
        assert resume["full_name"] == "Aarav Mehta"
        assert resume["email"] == "aarav.rb@example.com"
        assert resume["phone"] == ""
        assert resume["experience"] == []
        assert resume["certifications"] == []
        assert "Python" in resume["skills"]
        assert len(resume["projects"]) == 1

    db = rb_test_db["session_factory"]()
    try:
        assert db.query(CandidateProfile).count() == 1
    finally:
        db.close()


def test_generate_ats_resume_requires_authentication(rb_test_db):
    with TestClient(app) as client:
        res = client.post("/api/resume-builder/generate", json={})
        assert res.status_code == 401


def test_generate_ats_resume_missing_profile_and_ownership(rb_test_db):
    with TestClient(app) as client:
        res_missing = client.post(
            "/api/resume-builder/generate",
            headers={"Authorization": f"Bearer {rb_test_db['token_b']}"},
            json={},
        )
        assert res_missing.status_code == 404

        res_forbidden = client.post(
            "/api/resume-builder/generate",
            headers={"Authorization": f"Bearer {rb_test_db['token_b']}"},
            json={"profile_id": rb_test_db["profile_a_id"]},
        )
        assert res_forbidden.status_code == 403


def test_generate_ats_resume_handles_gemini_failures_and_malformed_json(rb_test_db, monkeypatch):
    def raise_quota(*_args, **_kwargs):
        raise GeminiServiceError(429, "Gemini API quota exceeded. Please try again later.")

    monkeypatch.setattr(rb_router, "generate_ats_resume", raise_quota)
    with TestClient(app) as client:
        res_quota = client.post(
            "/api/resume-builder/generate",
            headers={"Authorization": f"Bearer {rb_test_db['token_a']}"},
            json={},
        )
        assert res_quota.status_code == 429

    monkeypatch.setattr(rb_router, "generate_ats_resume", gemini_service.generate_ats_resume)

    class _FakeModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text="{bad-json")

    class _FakeClient:
        models = _FakeModels()

    monkeypatch.setattr(gemini_service, "_get_gemini_client", lambda: _FakeClient())
    with TestClient(app) as client:
        res_malformed = client.post(
            "/api/resume-builder/generate",
            headers={"Authorization": f"Bearer {rb_test_db['token_a']}"},
            json={},
        )
        assert res_malformed.status_code == 502


def _extract_all_docx_text(doc: Document) -> str:
    chunks = [p.text for p in doc.paragraphs]
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                chunks.extend(p.text for p in cell.paragraphs)
    return "\n".join(chunks)


def test_export_docx_and_pdf_produce_valid_readable_files(rb_test_db):
    edited_resume = _sample_ats_resume()
    edited_resume.headline = "Edited Backend Engineer"
    edited_resume.experience = [
        ResumeExperienceItem(
            role="Software Engineering Intern",
            company="Cogniview Labs",
            duration="Summer 2025",
            bullets=["Built FastAPI endpoints with automated pytest coverage."],
        )
    ]
    edited_resume.certifications = ["AWS Certified Cloud Practitioner"]

    with TestClient(app) as client:
        for template in (
            "minimalist",
            "modern-creative",
            "professional",
            "student-fresher",
            "elegant",
            "technology",
            "classic",
            "modern",
            "compact",
        ):
            res_docx = client.post(
                "/api/resume-builder/export/docx",
                headers={"Authorization": f"Bearer {rb_test_db['token_a']}"},
                json={"template": template, "resume": edited_resume.model_dump()},
            )
            assert res_docx.status_code == 200
            assert "wordprocessingml" in res_docx.headers["content-type"]
            doc = Document(BytesIO(res_docx.content))
            docx_text = _extract_all_docx_text(doc)
            assert "Aarav Mehta" in docx_text
            assert "Edited Backend Engineer" in docx_text
            assert "Cogniview Labs" in docx_text
            assert "AWS Certified Cloud Practitioner" in docx_text

            res_pdf = client.post(
                "/api/resume-builder/export/pdf",
                headers={"Authorization": f"Bearer {rb_test_db['token_a']}"},
                json={"template": template, "resume": edited_resume.model_dump()},
            )
            assert res_pdf.status_code == 200
            assert res_pdf.headers["content-type"].startswith("application/pdf")
            reader = PdfReader(BytesIO(res_pdf.content))
            pdf_text = "\n".join((page.extract_text() or "") for page in reader.pages)
            assert "Aarav Mehta" in pdf_text
            assert "Edited Backend Engineer" in pdf_text
            assert "Cogniview Labs" in pdf_text


def test_export_preserves_unicode_and_wraps_long_urls_and_headings(rb_test_db):
    unicode_resume = AtsResumeDocument(
        full_name="José Álvarez",
        email="jose@example.com",
        phone="",
        location="Bengaluru — India",
        linkedin_or_portfolio="https://www.linkedin.com/in/jose-alvarez-software-engineer-with-a-very-long-profile-handle-2026",
        headline="Full-Stack Engineer — Python & React",
        summary="Built “scalable” APIs & reduced latency by 30% – serving 10k+ users.",
        skills=["Python", "FastAPI", "React"],
        experience=[
            ResumeExperienceItem(
                role="Backend Intern",
                company="Cogniview Labs",
                duration="May – Aug 2025",
                bullets=["Designed REST endpoints — validated with pytest."],
            )
        ],
        projects=[
            ResumeProjectItem(
                name="Enterprise Distributed Resume & Interview Intelligence Platform — Phase 2",
                technologies="Python, FastAPI, React, Tailwind CSS, SQLite, SQLAlchemy",
                bullets=["Implemented clean Unicode text extraction — zero data loss."],
            )
        ],
        education=[
            ResumeEducationItem(
                degree="B.Tech — Computer Science",
                institution="National Institute of Technology",
                year="2025",
            )
        ],
        certifications=[],
    )

    with TestClient(app) as client:
        for template in (
            "minimalist",
            "modern-creative",
            "professional",
            "student-fresher",
            "elegant",
            "technology",
            "classic",
            "modern",
            "compact",
        ):
            res_docx = client.post(
                "/api/resume-builder/export/docx",
                headers={"Authorization": f"Bearer {rb_test_db['token_a']}"},
                json={"template": template, "resume": unicode_resume.model_dump()},
            )
            assert res_docx.status_code == 200
            doc = Document(BytesIO(res_docx.content))
            docx_text = _extract_all_docx_text(doc)
            assert "José Álvarez" in docx_text
            assert "Bengaluru — India" in docx_text
            assert "May – Aug 2025" in docx_text
            assert "jose-alvarez-software-engineer-with-a-very-long-profile-handle-2026" in docx_text

            res_pdf = client.post(
                "/api/resume-builder/export/pdf",
                headers={"Authorization": f"Bearer {rb_test_db['token_a']}"},
                json={"template": template, "resume": unicode_resume.model_dump()},
            )
            assert res_pdf.status_code == 200
            reader = PdfReader(BytesIO(res_pdf.content))
            pdf_text = "\n".join((page.extract_text() or "") for page in reader.pages)
            assert "?" not in pdf_text
            assert "José Álvarez" in pdf_text
            assert "—" in pdf_text
            assert "–" in pdf_text
            assert "alvarez-software-engineer" in pdf_text.replace("\n", "")
            assert "2026" in pdf_text
            assert "Phase 2" in pdf_text
