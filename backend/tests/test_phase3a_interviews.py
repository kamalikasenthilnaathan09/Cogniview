import json
from types import SimpleNamespace

from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.db.database import Base, get_db
from app.db.models import CandidateProfile
from app.main import app
from app.services import gemini_service


@pytest.fixture()
def seeded_profile(tmp_path):
    db_file = tmp_path / "test_phase3a.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    profile = CandidateProfile(
        candidate_name="Samira Patel",
        headline="AI & Backend Developer",
        experience_level="Junior",
        years_of_experience=1.5,
        skills_json='["Python", "FastAPI", "SQLite", "React"]',
        projects_json='["Cogniview Resume Parser"]',
        education_json='["B.Tech Computer Science"]',
        focus_areas_json='["FastAPI", "REST APIs"]',
        summary="AI & Backend Developer experienced in Python, FastAPI, and SQLite.",
        source_filename="samira.pdf",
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


def test_create_chatbot_interview_session_and_retrieve(monkeypatch, seeded_profile):
    mock_questions = {
        "questions": [
            {
                "question_text": "What does HTTP status code 413 represent in a REST API?",
                "question_type": "mcq",
                "difficulty": "Intermediate",
                "topic": "REST APIs",
                "mcq_choices": ["200 OK", "401 Unauthorized", "413 Payload Too Large", "500 Internal Server Error"],
                "coding_test_cases": None,
            },
            {
                "question_text": "Define dependency injection in FastAPI in one or two sentences.",
                "question_type": "technical",
                "difficulty": "Intermediate",
                "topic": "FastAPI",
                "mcq_choices": None,
                "coding_test_cases": None,
            },
            {
                "question_text": "In your Cogniview Resume Parser, why validate file signatures beyond MIME type?",
                "question_type": "resume_project",
                "difficulty": "Intermediate",
                "topic": "Security",
                "mcq_choices": None,
                "coding_test_cases": None,
            },
            {
                "question_text": "Which SQLite constraint prevents duplicate user emails?",
                "question_type": "technical",
                "difficulty": "Intermediate",
                "topic": "Databases",
                "mcq_choices": None,
                "coding_test_cases": None,
            },
            {
                "question_text": "Write a Python function that returns the first non-repeating character in a string.",
                "question_type": "coding",
                "difficulty": "Intermediate",
                "topic": "Python Algorithms",
                "mcq_choices": None,
                "coding_test_cases": [
                    {"input": "leetcode", "expected_output": "l"},
                    {"input": "aabb", "expected_output": ""},
                ],
            },
        ]
    }

    captured_prompts = []

    class FakeModels:
        def generate_content(self, **kwargs):
            captured_prompts.append(kwargs.get("contents", ""))
            return SimpleNamespace(text=json.dumps(mock_questions))

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=FakeModels()),
    )

    with TestClient(app) as client:
        create_res = client.post(
            "/api/interviews",
            json={
                "candidate_profile_id": seeded_profile,
                "target_role": "Backend Python Developer",
                "experience_level": "Junior",
                "mode": "chatbot_technical",
                "difficulty": "Intermediate",
                "duration_minutes": 30,
                "question_count": 5,
                "programming_language": "Python",
                "topics": ["FastAPI", "REST APIs", "Python Algorithms"],
            },
        )
        assert create_res.status_code == 201
        session_data = create_res.json()
        assert session_data["success"] is True
        assert session_data["mode"] == "chatbot_technical"
        assert session_data["programming_language"] == "Python"
        assert len(session_data["questions"]) == 5
        assert session_data["questions"][0]["mcq_choices"][2] == "413 Payload Too Large"
        assert len(session_data["questions"][4]["coding_test_cases"]) == 2
        assert "CHATBOT TECHNICAL INTERVIEW" in captured_prompts[0]

        session_id = session_data["id"]

        # Retrieve session
        get_res = client.get(f"/api/interviews/{session_id}")
        assert get_res.status_code == 200
        assert get_res.json()["id"] == session_id
        assert len(get_res.json()["questions"]) == 5

        # Retrieve interview history
        history_res = client.get("/api/interviews")
        assert history_res.status_code == 200
        history_items = history_res.json()["sessions"]
        assert len(history_items) == 1
        assert history_items[0]["candidate_name"] == "Samira Patel"
        assert history_items[0]["target_role"] == "Backend Python Developer"

        # Record transparent integrity event
        integrity_res = client.post(
            f"/api/interviews/{session_id}/integrity-events",
            json={"event_type": "tab_switch", "details": "Candidate switched browser tab briefly."},
        )
        assert integrity_res.status_code == 201
        integrity_body = integrity_res.json()
        assert integrity_body["success"] is True
        assert integrity_body["event_type"] == "tab_switch"
        assert "advisory" in integrity_body["advisory_note"].lower()


def test_create_live_video_interview_session(monkeypatch, seeded_profile):
    mock_questions = {
        "questions": [
            {
                "question_text": "What originally drew you into software engineering, and what kind of work excites you most?",
                "question_type": "behavioral",
                "difficulty": "Beginner",
                "topic": "Warm-up",
                "mcq_choices": None,
                "coding_test_cases": None,
            },
            {
                "question_text": "Looking back at your B.Tech Computer Science studies, which project taught you the most?",
                "question_type": "behavioral",
                "difficulty": "Beginner",
                "topic": "Education",
                "mcq_choices": None,
                "coding_test_cases": None,
            },
            {
                "question_text": "Walk me through the architecture of your Cogniview Resume Parser.",
                "question_type": "resume_project",
                "difficulty": "Beginner",
                "topic": "System Architecture",
                "mcq_choices": None,
                "coding_test_cases": None,
            },
            {
                "question_text": "In your own words, how does a REST API handle stateless authentication?",
                "question_type": "technical",
                "difficulty": "Beginner",
                "topic": "REST APIs",
                "mcq_choices": None,
                "coding_test_cases": None,
            },
            {
                "question_text": "Tell me about a challenging bug you resolved recently and how you approached it.",
                "question_type": "behavioral",
                "difficulty": "Beginner",
                "topic": "Problem Solving",
                "mcq_choices": None,
                "coding_test_cases": None,
            },
        ]
    }

    captured_prompts = []

    class FakeModels:
        def generate_content(self, **kwargs):
            captured_prompts.append(kwargs.get("contents", ""))
            return SimpleNamespace(text=json.dumps(mock_questions))

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=FakeModels()),
    )

    with TestClient(app) as client:
        res = client.post(
            "/api/interviews",
            json={
                "candidate_profile_id": seeded_profile,
                "target_role": "Software Engineer Intern",
                "experience_level": "Entry-Level / Intern",
                "mode": "live_video",
                "difficulty": "Beginner",
                "duration_minutes": 20,
                "question_count": 5,
                "topics": [],
            },
        )
    assert res.status_code == 201
    assert res.json()["mode"] == "live_video"
    assert res.json()["programming_language"] is None
    assert len(res.json()["questions"]) == 5
    assert "LIVE SPOKEN AI VIDEO INTERVIEW" in captured_prompts[0]
    assert all(q["mcq_choices"] is None and q["coding_test_cases"] is None for q in res.json()["questions"])


def test_missing_profile_and_invalid_configurations(seeded_profile):
    with TestClient(app) as client:
        missing_profile = client.post(
            "/api/interviews",
            json={
                "candidate_profile_id": 99999,
                "target_role": "Backend Developer",
                "experience_level": "Junior",
                "mode": "live_video",
                "difficulty": "Intermediate",
                "duration_minutes": 30,
                "question_count": 5,
            },
        )
        assert missing_profile.status_code == 404

        # Chatbot mode without programming_language -> 422
        missing_lang = client.post(
            "/api/interviews",
            json={
                "candidate_profile_id": seeded_profile,
                "target_role": "Backend Developer",
                "experience_level": "Junior",
                "mode": "chatbot_technical",
                "difficulty": "Intermediate",
                "duration_minutes": 30,
                "question_count": 5,
            },
        )
        assert missing_lang.status_code == 422

        # Invalid duration -> 422
        bad_duration = client.post(
            "/api/interviews",
            json={
                "candidate_profile_id": seeded_profile,
                "target_role": "Backend Developer",
                "experience_level": "Junior",
                "mode": "live_video",
                "difficulty": "Intermediate",
                "duration_minutes": 2,
                "question_count": 5,
            },
        )
        assert bad_duration.status_code == 422

        # Missing session on GET and integrity-events -> 404
        assert client.get("/api/interviews/99999").status_code == 404
        assert (
            client.post(
                "/api/interviews/99999/integrity-events",
                json={"event_type": "tab_switch"},
            ).status_code
            == 404
        )


def test_gemini_failures_during_question_generation(monkeypatch, seeded_profile):
    payload = {
        "candidate_profile_id": seeded_profile,
        "target_role": "Backend Developer",
        "experience_level": "Junior",
        "mode": "live_video",
        "difficulty": "Intermediate",
        "duration_minutes": 30,
        "question_count": 3,
    }

    # Missing API key -> 503
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    with TestClient(app) as client:
        res_503 = client.post("/api/interviews", json=payload)
    assert res_503.status_code == 503

    # Quota limit -> 429
    class QuotaModels:
        def generate_content(self, **_kwargs):
            raise genai_errors.APIError(429, {"error": {"message": "RESOURCE_EXHAUSTED"}})

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=QuotaModels()),
    )
    with TestClient(app) as client:
        res_429 = client.post("/api/interviews", json=payload)
    assert res_429.status_code == 429

    # Invalid JSON -> 502
    class BadJsonModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text="{invalid")

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=BadJsonModels()),
    )
    with TestClient(app) as client:
        res_502 = client.post("/api/interviews", json=payload)
    assert res_502.status_code == 502
