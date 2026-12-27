import json
from types import SimpleNamespace

from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.db.database import Base, get_db
from app.db.models import CandidateProfile, InterviewQuestion, InterviewSession
from app.main import app
from app.services import gemini_service


@pytest.fixture()
def seeded_live_session(tmp_path):
    db_file = tmp_path / "test_phase3b.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    profile = CandidateProfile(
        candidate_name="Maya Lin",
        headline="Full-Stack Software Engineer",
        experience_level="Junior",
        years_of_experience=2.0,
        skills_json='["Python", "FastAPI", "React"]',
        projects_json='["Cogniview Platform"]',
        education_json='["B.S. Software Engineering"]',
        focus_areas_json='["REST APIs", "React Hooks"]',
        summary="Full-Stack Software Engineer with experience in Python, FastAPI, and React.",
    )
    db.add(profile)
    db.flush()

    session = InterviewSession(
        candidate_profile_id=profile.id,
        target_role="Full-Stack Developer",
        experience_level="Junior",
        mode="live_video",
        difficulty="Intermediate",
        duration_minutes=20,
        question_count=2,
        status="configured",
    )
    db.add(session)
    db.flush()

    db.add(
        InterviewQuestion(
            session_id=session.id,
            question_text="Tell me about how you structured your FastAPI backend in Cogniview.",
            question_type="resume_project",
            difficulty="Intermediate",
            topic="FastAPI",
            display_order=1,
        )
    )
    db.add(
        InterviewQuestion(
            session_id=session.id,
            question_text="How do you manage side effects and cleanup in React hooks?",
            question_type="technical",
            difficulty="Intermediate",
            topic="React Hooks",
            display_order=2,
        )
    )
    db.commit()
    db.refresh(session)
    session_id = session.id
    db.close()

    def override_get_db():
        s = TestingSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield session_id
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_full_live_interview_conversation_loop_and_completion(monkeypatch, seeded_live_session):
    session_id = seeded_live_session

    responses = [
        # Turn 1: Gemini asks a follow-up on Q1
        {
            "acknowledgment_and_response": "That's a clean modular structure.",
            "should_follow_up": True,
            "follow_up_question": "How did you handle validation errors in your FastAPI routers?",
        },
        # Turn 2: Even if Gemini says should_follow_up=True, backend caps follow-ups at 1 and advances to Q2!
        {
            "acknowledgment_and_response": "Great, clear Pydantic validation is very helpful.",
            "should_follow_up": True,
            "follow_up_question": "Should be suppressed by loop guard",
        },
        # Turn 3: Final answer on Q2 completes the interview
        {
            "acknowledgment_and_response": "Excellent explanation of useEffect cleanup functions.",
            "should_follow_up": False,
            "follow_up_question": None,
        },
    ]

    class FakeModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text=json.dumps(responses.pop(0)))

    monkeypatch.setattr(
        gemini_service,
        "_get_gemini_client",
        lambda: SimpleNamespace(models=FakeModels()),
    )

    with TestClient(app) as client:
        # 1. Start conversation
        start_res = client.post(f"/api/interviews/{session_id}/live/start")
        assert start_res.status_code == 200
        start_data = start_res.json()
        assert start_data["status"] == "in_progress"
        assert start_data["current_question_order"] == 1
        assert start_data["total_questions"] == 2
        assert "Maya Lin" in start_data["greeting_text"]
        assert len(start_data["turns"]) == 2  # greeting + Q1

        # 2. Submit answer -> extra follow-up is strictly suppressed (MAX_FOLLOW_UPS_PER_QUESTION=0)
        turn1 = client.post(
            f"/api/interviews/{session_id}/live/turn",
            json={"answer_text": "I separated routers, schemas, and services."},
        )
        assert turn1.status_code == 200
        t1 = turn1.json()
        assert t1["is_follow_up"] is False
        assert t1["current_question_order"] == 2
        assert t1["is_completed"] is False
        assert "React hooks" in t1["next_question_text"]

        # 3. Submit final answer -> interview completes
        turn2 = client.post(
            f"/api/interviews/{session_id}/live/turn",
            json={"answer_text": "I return a cleanup function from useEffect to stop media tracks."},
        )
        assert turn2.status_code == 200
        t2 = turn2.json()
        assert t2["is_follow_up"] is False
        assert t2["is_completed"] is True
        assert t2["status"] == "completed"
        # greeting + Q1 + A1 + Q2 + A2 + Closing = 6 turns (no extra follow-up)
        assert len(t2["turns"]) == 6

        # 4. Submitting after completion returns 409
        after_complete = client.post(
            f"/api/interviews/{session_id}/live/turn",
            json={"answer_text": "Extra answer"},
        )
        assert after_complete.status_code == 409


def test_live_end_and_invalid_inputs_and_gemini_failures(monkeypatch, seeded_live_session):
    session_id = seeded_live_session

    with TestClient(app) as client:
        # Invalid session IDs -> 404
        assert client.post("/api/interviews/99999/live/start").status_code == 404
        assert (
            client.post("/api/interviews/99999/live/turn", json={"answer_text": "Hello"}).status_code
            == 404
        )
        assert client.post("/api/interviews/99999/live/end").status_code == 404

        # Start valid session
        assert client.post(f"/api/interviews/{session_id}/live/start").status_code == 200

        # Empty answer -> 422
        assert (
            client.post(f"/api/interviews/{session_id}/live/turn", json={"answer_text": "   "}).status_code
            == 422
        )

        # Gemini quota error -> 429
        class QuotaModels:
            def generate_content(self, **_kwargs):
                raise genai_errors.APIError(429, {"error": {"message": "RESOURCE_EXHAUSTED"}})

        monkeypatch.setattr(
            gemini_service,
            "_get_gemini_client",
            lambda: SimpleNamespace(models=QuotaModels()),
        )
        err_res = client.post(
            f"/api/interviews/{session_id}/live/turn",
            json={"answer_text": "My answer during quota test."},
        )
        assert err_res.status_code == 429

        # End interview early -> 200 completed
        end_res = client.post(f"/api/interviews/{session_id}/live/end")
        assert end_res.status_code == 200
        assert end_res.json()["status"] == "completed"
