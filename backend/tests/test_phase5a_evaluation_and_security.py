import json
from types import SimpleNamespace

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.security import auth_rate_limiter, create_access_token, hash_password
from app.db.database import Base, get_db
from app.db.models import CandidateProfile, InterviewQuestion, InterviewSession, InterviewTurn, User
from app.main import app
from app.routers import interviews as interviews_router
from app.schemas.interview import InterviewEvaluationResult, LiveConversationDecision
from app.services import gemini_service
from app.services.gemini_service import GeminiServiceError


@pytest.fixture()
def phase5a_db(tmp_path):
    db_file = tmp_path / "test_phase5a.db"
    engine = create_engine(
        f"sqlite:///{db_file.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    auth_rate_limiter.enabled = False

    db = TestingSessionLocal()
    owner = User(
        full_name="Owner User",
        email="owner.p5a@example.com",
        hashed_password=hash_password("StrongPass1!"),
        is_active=True,
    )
    other = User(
        full_name="Other User",
        email="other.p5a@example.com",
        hashed_password=hash_password("StrongPass1!"),
        is_active=True,
    )
    db.add_all([owner, other])
    db.commit()
    db.refresh(owner)
    db.refresh(other)

    profile = CandidateProfile(
        user_id=owner.id,
        candidate_name="Owner User",
        headline="Backend Developer",
        experience_level="Junior",
        skills_json=json.dumps(["Python", "FastAPI"]),
        projects_json=json.dumps(["Cogniview"]),
        education_json=json.dumps(["B.Tech CS"]),
        focus_areas_json=json.dumps(["REST APIs"]),
        summary="Backend developer experienced in Python and FastAPI.",
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)

    session = InterviewSession(
        user_id=owner.id,
        candidate_profile_id=profile.id,
        target_role="Backend Engineer",
        experience_level="Junior",
        mode="live_video",
        difficulty="Intermediate",
        duration_minutes=20,
        question_count=1,
        topics_json=json.dumps(["FastAPI"]),
        status="configured",
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    q1 = InterviewQuestion(
        session_id=session.id,
        question_text="Explain how FastAPI dependency injection works.",
        question_type="technical",
        difficulty="Intermediate",
        topic="FastAPI",
        display_order=1,
    )
    db.add(q1)
    db.commit()

    owner_token, _ = create_access_token(user_id=owner.id, token_version=owner.token_version)
    other_token, _ = create_access_token(user_id=other.id, token_version=other.token_version)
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
        yield {
            "session_factory": TestingSessionLocal,
            "owner_token": owner_token,
            "other_token": other_token,
            "session_id": session_id,
        }
    finally:
        app.dependency_overrides.clear()
        auth_rate_limiter.enabled = True
        engine.dispose()


def _sample_eval() -> InterviewEvaluationResult:
    return InterviewEvaluationResult(
        overall_score=84,
        technical_knowledge_score=86,
        communication_score=82,
        relevance_score=84,
        summary="Clear explanation of FastAPI Depends() and request-scoped lifecycle.",
        strengths=["Accurate explanation of Depends()", "Structured response"],
        areas_for_improvement=["Could mention testing with dependency_overrides"],
        preparation_suggestions=["Practice FastAPI dependency override patterns"],
    )


def test_live_interview_ownership_enforced_across_all_endpoints(phase5a_db):
    sid = phase5a_db["session_id"]
    other_headers = {"Authorization": f"Bearer {phase5a_db['other_token']}"}

    with TestClient(app) as client:
        assert client.post(f"/api/interviews/{sid}/live/start", headers=other_headers).status_code == 403
        assert (
            client.post(
                f"/api/interviews/{sid}/live/turn",
                headers=other_headers,
                json={"answer_text": "Unauthorized answer"},
            ).status_code
            == 403
        )
        assert client.post(f"/api/interviews/{sid}/live/end", headers=other_headers).status_code == 403
        assert client.post(f"/api/interviews/{sid}/evaluate", headers=other_headers).status_code == 403
        assert client.get(f"/api/interviews/{sid}/evaluation", headers=other_headers).status_code == 403


def test_answer_persistence_and_evaluation_updates_history_score(phase5a_db, monkeypatch):
    sid = phase5a_db["session_id"]
    headers = {"Authorization": f"Bearer {phase5a_db['owner_token']}"}

    monkeypatch.setattr(
        interviews_router,
        "evaluate_live_turn_and_respond",
        lambda *args, **kwargs: LiveConversationDecision(
            acknowledgment_and_response="Great explanation of Depends() and request-scoped resources.",
            should_follow_up=False,
            follow_up_question=None,
        ),
    )
    monkeypatch.setattr(
        interviews_router,
        "evaluate_interview_session",
        lambda *args, **kwargs: _sample_eval(),
    )

    with TestClient(app) as client:
        # Cannot evaluate before any answer is submitted
        res_empty = client.post(f"/api/interviews/{sid}/evaluate", headers=headers)
        assert res_empty.status_code == 400

        # Start and submit answer
        res_start = client.post(f"/api/interviews/{sid}/live/start", headers=headers)
        assert res_start.status_code == 200

        res_turn = client.post(
            f"/api/interviews/{sid}/live/turn",
            headers=headers,
            json={"answer_text": "FastAPI uses Depends to inject reusable dependencies like DB sessions."},
        )
        assert res_turn.status_code == 200
        assert res_turn.json()["is_completed"] is True
        assert any(t["speaker"] == "candidate" for t in res_turn.json()["turns"])

        # Evaluate and persist score
        res_eval = client.post(f"/api/interviews/{sid}/evaluate", headers=headers)
        assert res_eval.status_code == 200
        assert res_eval.json()["overall_score"] == 84.0
        assert res_eval.json()["evaluation"]["technical_knowledge_score"] == 86

        # Retrieve persisted evaluation
        res_get = client.get(f"/api/interviews/{sid}/evaluation", headers=headers)
        assert res_get.status_code == 200
        assert res_get.json()["overall_score"] == 84.0

        # Confirm overall_score appears in GET /api/interviews history
        res_hist = client.get("/api/interviews", headers=headers)
        assert res_hist.status_code == 200
        matched = [s for s in res_hist.json()["sessions"] if s["id"] == sid]
        assert len(matched) == 1
        assert matched[0]["overall_score"] == 84.0
        assert matched[0]["status"] == "completed"


def test_evaluation_failure_does_not_fabricate_score(phase5a_db, monkeypatch):
    sid = phase5a_db["session_id"]
    headers = {"Authorization": f"Bearer {phase5a_db['owner_token']}"}

    # Seed one persisted candidate answer directly
    db = phase5a_db["session_factory"]()
    session = db.query(InterviewSession).filter(InterviewSession.id == sid).first()
    session.status = "completed"
    db.add(
        InterviewTurn(
            session_id=sid,
            question_id=None,
            speaker="candidate",
            message_text="I use Depends() for database sessions.",
            turn_type="answer",
            question_order=1,
            is_follow_up=False,
        )
    )
    db.commit()
    db.close()

    def raise_quota(*_args, **_kwargs):
        raise GeminiServiceError(429, "Gemini quota exceeded.")

    monkeypatch.setattr(interviews_router, "evaluate_interview_session", raise_quota)
    with TestClient(app) as client:
        res_err = client.post(f"/api/interviews/{sid}/evaluate", headers=headers)
        assert res_err.status_code == 429

    # Malformed Gemini JSON -> 502
    monkeypatch.setattr(interviews_router, "evaluate_interview_session", gemini_service.evaluate_interview_session)

    class _FakeModels:
        def generate_content(self, **_kwargs):
            return SimpleNamespace(text="{invalid-json")

    class _FakeClient:
        models = _FakeModels()

    monkeypatch.setattr(gemini_service, "_get_gemini_client", lambda: _FakeClient())
    with TestClient(app) as client:
        res_bad = client.post(f"/api/interviews/{sid}/evaluate", headers=headers)
        assert res_bad.status_code == 502

    # Score MUST remain None
    db = phase5a_db["session_factory"]()
    session = db.query(InterviewSession).filter(InterviewSession.id == sid).first()
    assert session.overall_score is None
    assert session.evaluation_json is None
    db.close()


def test_mandatory_question_order_intro_and_project(monkeypatch):
    """Verify Live and Chatbot use distinct prompts, generate 5 unique questions, and avoid repeats."""
    from app.schemas.interview import GeneratedQuestionItem, GeneratedQuestionsPayload
    from app.schemas.profile import CandidateProfileExtraction

    seen_prompts = []
    call_idx = {"n": 0}

    def _fake_call(prompt, *_args, **_kwargs):
        seen_prompts.append(prompt)
        call_idx["n"] += 1
        if call_idx["n"] == 1:
            return GeneratedQuestionsPayload(
                questions=[
                    GeneratedQuestionItem(
                        question_text="What motivated you to pursue backend engineering?",
                        question_type="behavioral",
                        difficulty="Beginner",
                        topic="Motivation",
                    ),
                    GeneratedQuestionItem(
                        question_text="How did your B.Tech CS coursework shape your coding style?",
                        question_type="behavioral",
                        difficulty="Intermediate",
                        topic="Education",
                    ),
                    GeneratedQuestionItem(
                        question_text="Explain Python GIL and concurrency tradeoffs.",
                        question_type="technical",
                        difficulty="Intermediate",
                        topic="Python",
                    ),
                    # Duplicate / substantially similar to history -> MUST be filtered & retried
                    GeneratedQuestionItem(
                        question_text="Explain the Python GIL and concurrency tradeoffs in detail.",
                        question_type="technical",
                        difficulty="Intermediate",
                        topic="Python",
                    ),
                    GeneratedQuestionItem(
                        question_text="How would you troubleshoot slow SQLite queries in production?",
                        question_type="technical",
                        difficulty="Intermediate",
                        topic="Databases",
                    ),
                ]
            )
        return GeneratedQuestionsPayload(
            questions=[
                GeneratedQuestionItem(
                    question_text="Walk through how you handled authentication errors in Cogniview AI Platform.",
                    question_type="resume_project",
                    difficulty="Intermediate",
                    topic="Projects",
                ),
            ]
        )

    monkeypatch.setattr(gemini_service, "_call_gemini_json", _fake_call)

    profile = CandidateProfileExtraction(
        candidate_name="Aarav",
        experience_level="Junior",
        skills=["Python", "SQLite"],
        projects=["Cogniview AI Platform"],
        education=["B.Tech CS"],
        summary="Backend dev",
    )
    live_qs = gemini_service.generate_interview_questions(
        profile,
        target_role="Backend Engineer",
        experience_level="Junior",
        mode="live_video",
        difficulty="Intermediate",
        question_count=5,
        avoid_questions=["How does Python manage memory with reference counting?"],
    )
    assert len(live_qs) == 5
    assert "LIVE SPOKEN AI VIDEO INTERVIEW" in seen_prompts[0]
    assert "How does Python manage memory with reference counting?" in seen_prompts[0]
    # Duplicate phrasing was filtered and replaced by the retry question
    assert any("Cogniview AI Platform" in q.question_text for q in live_qs)
    assert len({q.question_text for q in live_qs}) == 5

    # Verify Chatbot mode uses a separate prompt tailored for typed answers
    seen_prompts.clear()
    monkeypatch.setattr(
        gemini_service,
        "_call_gemini_json",
        lambda prompt, *a, **kw: (
            seen_prompts.append(prompt)
            or GeneratedQuestionsPayload(
                questions=[
                    GeneratedQuestionItem(
                        question_text="What is the time complexity of a Python dict lookup?",
                        question_type="technical",
                        difficulty="Intermediate",
                        topic="Data Structures",
                    ),
                    GeneratedQuestionItem(
                        question_text="Which HTTP status code indicates an unauthenticated request?",
                        question_type="mcq",
                        difficulty="Intermediate",
                        topic="HTTP",
                        mcq_choices=["200", "400", "401", "404"],
                    ),
                    GeneratedQuestionItem(
                        question_text="Difference between list and tuple in Python?",
                        question_type="technical",
                        difficulty="Intermediate",
                        topic="Python Basics",
                    ),
                    GeneratedQuestionItem(
                        question_text="When should you add an index to a SQLite column?",
                        question_type="technical",
                        difficulty="Intermediate",
                        topic="Databases",
                    ),
                    GeneratedQuestionItem(
                        question_text="Write a function returning unique elements preserving order.",
                        question_type="coding",
                        difficulty="Intermediate",
                        topic="Algorithms",
                    ),
                ]
            )
        ),
    )
    chat_qs = gemini_service.generate_interview_questions(
        profile,
        target_role="Backend Engineer",
        experience_level="Junior",
        mode="chatbot_technical",
        difficulty="Intermediate",
        question_count=5,
        programming_language="Python",
    )
    assert len(chat_qs) == 5
    assert "CHATBOT TECHNICAL INTERVIEW" in seen_prompts[0]
    assert "LIVE SPOKEN AI VIDEO INTERVIEW" not in seen_prompts[0]


def test_question_history_is_isolated_between_candidates(phase5a_db):
    """Different authenticated users must never share private question history."""
    db = phase5a_db["session_factory"]()
    try:
        sess = db.query(InterviewSession).filter(InterviewSession.id == phase5a_db["session_id"]).first()
        owner = db.query(User).filter(User.id == sess.user_id).first()
        other = db.query(User).filter(User.id != sess.user_id).first()
        # Seed a question on the owner's session
        from app.db.models import InterviewQuestion

        db.add(
            InterviewQuestion(
                session_id=sess.id,
                question_text="Owner-only secret project architecture question?",
                question_type="resume_project",
                difficulty="Intermediate",
                topic="Architecture",
                display_order=2,
            )
        )
        db.commit()

        owner_history = interviews_router._get_candidate_recent_question_history(
            db, current_user=owner, profile_id=sess.candidate_profile_id
        )
        other_history = interviews_router._get_candidate_recent_question_history(
            db, current_user=other, profile_id=sess.candidate_profile_id
        )
        assert "Owner-only secret project architecture question?" in owner_history
        assert "Owner-only secret project architecture question?" not in other_history
    finally:
        db.close()


def test_complete_multi_sentence_answer_persisted_and_evaluated_verbatim(phase5a_db, monkeypatch):
    """Multi-sentence answers must be saved verbatim across reloads and passed unchanged to evaluation."""
    sid = phase5a_db["session_id"]
    headers = {"Authorization": f"Bearer {phase5a_db['owner_token']}"}
    full_answer = (
        "I am a final-year computer science student focusing on backend and AI systems. "
        "I built the Cogniview platform using FastAPI, SQLAlchemy, and React to help candidates practice. "
        "In my project, I implemented structured resume parsing, Gemini-based profiling, and automated testing."
    )

    monkeypatch.setattr(
        interviews_router,
        "evaluate_live_turn_and_respond",
        lambda *args, **kwargs: LiveConversationDecision(
            acknowledgment_and_response="Thank you for that clear and complete introduction.",
            should_follow_up=False,
            follow_up_question=None,
        ),
    )

    captured_eval = {}

    def _fake_eval(*, target_role, difficulty, questions, turns):
        captured_eval["turns"] = turns
        return _sample_eval()

    monkeypatch.setattr(interviews_router, "evaluate_interview_session", _fake_eval)

    with TestClient(app) as client:
        res_start = client.post(f"/api/interviews/{sid}/live/start", headers=headers)
        assert res_start.status_code == 200

        res_turn = client.post(
            f"/api/interviews/{sid}/live/turn",
            headers=headers,
            json={"answer_text": full_answer},
        )
        assert res_turn.status_code == 200
        saved_answers = [
            t["message_text"] for t in res_turn.json()["turns"] if t["speaker"] == "candidate"
        ]
        assert saved_answers == [full_answer]

        # Simulate page reload via /live/start
        res_reload = client.post(f"/api/interviews/{sid}/live/start", headers=headers)
        assert res_reload.status_code == 200
        reloaded_answers = [
            t["message_text"] for t in res_reload.json()["turns"] if t["speaker"] == "candidate"
        ]
        assert reloaded_answers == [full_answer]

        # Verify evaluation receives the exact saved multi-sentence answer verbatim
        res_eval = client.post(f"/api/interviews/{sid}/evaluate", headers=headers)
        assert res_eval.status_code == 200
        evaluated_answers = [
            t["message_text"] for t in captured_eval["turns"] if t["speaker"] == "candidate"
        ]
        assert evaluated_answers == [full_answer]


def test_question_wise_evaluation_pairs_answers_and_skips_unanswered(monkeypatch):
    """Per-question evaluation must pair strictly with answered questions and compute performance level."""
    from app.schemas.interview import (
        GeminiInterviewEvaluationOutput,
        GeminiQuestionEvaluationOutput,
    )

    monkeypatch.setattr(
        gemini_service,
        "_call_gemini_json",
        lambda *args, **kwargs: GeminiInterviewEvaluationOutput(
            overall_score=86,
            technical_knowledge_score=88,
            communication_score=84,
            relevance_score=85,
            problem_solving_score=82,
            summary="Strong answer on Q1; Q2 was not answered.",
            strengths=["Clear FastAPI explanation"],
            areas_for_improvement=["Complete all questions"],
            preparation_suggestions=["Practice system design scenarios"],
            question_evaluations=[
                GeminiQuestionEvaluationOutput(
                    question_order=1,
                    score=86,
                    feedback="Accurate explanation of FastAPI dependency injection.",
                    answered_well="Mentioned Depends() and DB session lifecycle.",
                    missing_or_incorrect="Could mention yield cleanup.",
                    improvement_tip="Include exception handling details.",
                ),
                # Unanswered Q2 returned by model MUST be filtered out!
                GeminiQuestionEvaluationOutput(
                    question_order=2,
                    score=95,
                    feedback="Hallucinated praise for unanswered question.",
                ),
            ],
        ),
    )

    result = gemini_service.evaluate_interview_session(
        target_role="Backend Engineer",
        difficulty="Intermediate",
        questions=[
            {"display_order": 1, "question_type": "technical", "question_text": "How does Depends() work in FastAPI?"},
            {"display_order": 2, "question_type": "technical", "question_text": "How do you index SQLite tables?"},
        ],
        turns=[
            {"speaker": "candidate", "question_order": 1, "message_text": "FastAPI uses Depends() to inject DB sessions cleanly."},
        ],
    )
    assert result.performance_level == "Excellent"
    assert result.questions_answered == 1
    assert result.total_questions == 2
    assert result.problem_solving_score == 82
    assert len(result.question_evaluations) == 1
    assert result.question_evaluations[0].question_order == 1
    assert result.question_evaluations[0].candidate_answer == "FastAPI uses Depends() to inject DB sessions cleanly."
    assert result.question_evaluations[0].question_text == "How does Depends() work in FastAPI?"
