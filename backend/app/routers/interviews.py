import json
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_optional_current_user
from app.db.database import get_db
from app.db.models import (
    CandidateProfile,
    IntegrityEvent,
    InterviewQuestion,
    InterviewSession,
    InterviewTurn,
    User,
)
from app.schemas.interview import (
    CodingTestCase,
    IntegrityEventCreateRequest,
    IntegrityEventResponse,
    InterviewCreateRequest,
    InterviewEvaluationResponse,
    InterviewEvaluationResult,
    InterviewHistoryItem,
    InterviewHistoryResponse,
    InterviewQuestionResponse,
    InterviewSessionResponse,
    InterviewTurnResponse,
    LiveEndResponse,
    LiveStartResponse,
    LiveTurnRequest,
    LiveTurnResponse,
)
from app.schemas.profile import CandidateProfileExtraction
from app.services.gemini_service import (
    GeminiServiceError,
    evaluate_interview_session,
    evaluate_live_turn_and_respond,
    generate_interview_questions,
)

MAX_FOLLOW_UPS_PER_QUESTION = 0
STANDARD_QUESTION_COUNT = 5

router = APIRouter(tags=["Interviews"])

ADVISORY_INTEGRITY_NOTE = (
    "Integrity events are recorded transparently for advisory review only. "
    "They do not prove misconduct and do not automatically disqualify a candidate."
)


def _profile_record_to_extraction(record: CandidateProfile) -> CandidateProfileExtraction:
    return CandidateProfileExtraction(
        candidate_name=record.candidate_name,
        headline=record.headline,
        experience_level=record.experience_level,
        years_of_experience=record.years_of_experience,
        skills=json.loads(record.skills_json or "[]"),
        projects=json.loads(record.projects_json or "[]"),
        education=json.loads(record.education_json or "[]"),
        suggested_focus_areas=json.loads(record.focus_areas_json or "[]"),
        summary=record.summary,
    )


def _question_to_response(q: InterviewQuestion) -> InterviewQuestionResponse:
    mcq_choices = json.loads(q.mcq_choices_json) if q.mcq_choices_json else None
    raw_cases = json.loads(q.coding_test_cases_json) if q.coding_test_cases_json else None
    coding_test_cases = (
        [CodingTestCase(**case) for case in raw_cases] if raw_cases is not None else None
    )
    return InterviewQuestionResponse(
        id=q.id,
        session_id=q.session_id,
        question_text=q.question_text,
        question_type=q.question_type,
        difficulty=q.difficulty,
        topic=q.topic,
        display_order=q.display_order,
        mcq_choices=mcq_choices,
        coding_test_cases=coding_test_cases,
    )


def _session_to_response(session: InterviewSession) -> InterviewSessionResponse:
    return InterviewSessionResponse(
        success=True,
        id=session.id,
        candidate_profile_id=session.candidate_profile_id,
        target_role=session.target_role or "",
        experience_level=session.experience_level,
        mode=session.mode,
        difficulty=session.difficulty,
        duration_minutes=session.duration_minutes,
        question_count=session.question_count,
        programming_language=session.programming_language,
        topics=json.loads(session.topics_json or "[]"),
        status=session.status,
        overall_score=session.overall_score,
        created_at=session.created_at,
        updated_at=session.updated_at,
        questions=[_question_to_response(q) for q in session.questions],
    )


def _assert_session_access(session: InterviewSession, current_user: Optional[User]) -> None:
    if session.user_id is not None:
        if not current_user or session.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have permission to access this interview session.")


def _get_candidate_recent_question_history(
    db: Session,
    *,
    current_user: Optional[User],
    profile_id: int,
    limit: int = 60,
) -> List[str]:
    """Fetch recent previously asked questions strictly isolated to this candidate."""
    query = (
        db.query(InterviewQuestion.question_text)
        .join(InterviewSession, InterviewQuestion.session_id == InterviewSession.id)
    )
    if current_user is not None:
        query = query.filter(InterviewSession.user_id == current_user.id)
    else:
        query = query.filter(
            InterviewSession.user_id.is_(None),
            InterviewSession.candidate_profile_id == profile_id,
        )

    rows = (
        query.order_by(InterviewSession.created_at.desc(), InterviewQuestion.id.desc())
        .limit(limit * 2)
        .all()
    )
    seen: set[str] = set()
    unique_history: List[str] = []
    for (text,) in rows:
        cleaned = (text or "").strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            unique_history.append(cleaned)
        if len(unique_history) >= limit:
            break
    return unique_history


@router.post("", response_model=InterviewSessionResponse, status_code=201)
def create_interview_session(
    payload: InterviewCreateRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> InterviewSessionResponse:
    """Create a configured interview session and generate personalized questions."""
    profile_record = (
        db.query(CandidateProfile)
        .filter(CandidateProfile.id == payload.candidate_profile_id)
        .first()
    )
    if not profile_record:
        raise HTTPException(status_code=404, detail="Candidate profile not found.")
    if profile_record.user_id is not None and (
        not current_user or profile_record.user_id != current_user.id
    ):
        raise HTTPException(status_code=403, detail="You do not have permission to use this candidate profile.")

    profile_data = _profile_record_to_extraction(profile_record)
    avoid_questions = _get_candidate_recent_question_history(
        db,
        current_user=current_user,
        profile_id=profile_record.id,
    )

    try:
        generated = generate_interview_questions(
            profile_data,
            target_role=payload.target_role,
            experience_level=payload.experience_level,
            mode=payload.mode,
            difficulty=payload.difficulty,
            question_count=STANDARD_QUESTION_COUNT,
            programming_language=payload.programming_language,
            topics=payload.topics,
            avoid_questions=avoid_questions,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    session = InterviewSession(
        user_id=current_user.id if current_user else profile_record.user_id,
        candidate_profile_id=profile_record.id,
        target_role=payload.target_role,
        experience_level=payload.experience_level,
        mode=payload.mode,
        difficulty=payload.difficulty,
        duration_minutes=payload.duration_minutes,
        question_count=len(generated),
        programming_language=payload.programming_language,
        topics_json=json.dumps(payload.topics),
        status="configured",
    )
    db.add(session)
    db.flush()

    for idx, item in enumerate(generated, start=1):
        question = InterviewQuestion(
            session_id=session.id,
            question_text=item.question_text,
            question_type=item.question_type,
            difficulty=item.difficulty,
            topic=item.topic,
            display_order=idx,
            mcq_choices_json=json.dumps(item.mcq_choices) if item.mcq_choices is not None else None,
            coding_test_cases_json=(
                json.dumps([tc.model_dump() for tc in item.coding_test_cases])
                if item.coding_test_cases is not None
                else None
            ),
        )
        db.add(question)

    db.commit()
    db.refresh(session)
    return _session_to_response(session)


@router.get("", response_model=InterviewHistoryResponse)
def list_interview_history(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> InterviewHistoryResponse:
    """Retrieve persisted interview sessions ordered from newest to oldest."""
    query = db.query(InterviewSession)
    if current_user:
        query = query.filter(InterviewSession.user_id == current_user.id)
    else:
        query = query.filter(InterviewSession.user_id.is_(None))
    sessions = query.order_by(InterviewSession.created_at.desc(), InterviewSession.id.desc()).all()
    items: List[InterviewHistoryItem] = [
        InterviewHistoryItem(
            id=s.id,
            candidate_profile_id=s.candidate_profile_id,
            candidate_name=s.candidate_profile.candidate_name if s.candidate_profile else None,
            target_role=s.target_role or "",
            mode=s.mode,
            difficulty=s.difficulty,
            duration_minutes=s.duration_minutes,
            question_count=s.question_count,
            programming_language=s.programming_language,
            status=s.status,
            overall_score=s.overall_score,
            created_at=s.created_at,
        )
        for s in sessions
    ]
    return InterviewHistoryResponse(success=True, sessions=items)


@router.get("/{session_id}", response_model=InterviewSessionResponse)
def get_interview_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> InterviewSessionResponse:
    """Retrieve an interview session configuration and its generated questions."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    _assert_session_access(session, current_user)
    return _session_to_response(session)


@router.post("/{session_id}/integrity-events", response_model=IntegrityEventResponse, status_code=201)
def record_integrity_event(
    session_id: int,
    payload: IntegrityEventCreateRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> IntegrityEventResponse:
    """Record a transparent, advisory integrity event for an interview session."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    _assert_session_access(session, current_user)

    event = IntegrityEvent(
        session_id=session.id,
        event_type=payload.event_type,
        details=payload.details,
    )
    db.add(event)
    db.commit()
    db.refresh(event)

    return IntegrityEventResponse(
        success=True,
        id=event.id,
        session_id=event.session_id,
        event_type=event.event_type,
        details=event.details,
        occurred_at=event.occurred_at,
        advisory_note=ADVISORY_INTEGRITY_NOTE,
    )


def _turn_to_response(turn: InterviewTurn) -> InterviewTurnResponse:
    return InterviewTurnResponse(
        id=turn.id,
        session_id=turn.session_id,
        question_id=turn.question_id,
        speaker=turn.speaker,
        message_text=turn.message_text,
        turn_type=turn.turn_type,
        question_order=turn.question_order,
        is_follow_up=turn.is_follow_up,
        created_at=turn.created_at,
    )


@router.post("/{session_id}/live/start", response_model=LiveStartResponse)
def start_live_interview(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> LiveStartResponse:
    """Start (or resume) a live AI interview conversation and return the greeting + first question."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    _assert_session_access(session, current_user)

    if not session.questions:
        raise HTTPException(
            status_code=400,
            detail="This interview session has no generated questions.",
        )

    ordered_questions = sorted(session.questions, key=lambda q: q.display_order)
    total_questions = len(ordered_questions)

    if not session.turns:
        candidate_name = (
            session.candidate_profile.candidate_name
            if session.candidate_profile and session.candidate_profile.candidate_name
            else "there"
        )
        greeting_text = (
            f"Hello {candidate_name}, welcome to your Cogniview interview for the "
            f"{session.target_role or 'target'} role! Take a deep breath, relax, and answer "
            "each of the 5 questions comfortably at your own pace. Whenever you're ready, let's begin."
        )
        first_q = ordered_questions[0]

        session.status = "in_progress"
        session.current_question_order = first_q.display_order
        session.follow_ups_used = 0

        db.add(
            InterviewTurn(
                session_id=session.id,
                question_id=None,
                speaker="ai",
                message_text=greeting_text,
                turn_type="greeting",
                question_order=first_q.display_order,
                is_follow_up=False,
            )
        )
        db.add(
            InterviewTurn(
                session_id=session.id,
                question_id=first_q.id,
                speaker="ai",
                message_text=first_q.question_text,
                turn_type="question",
                question_order=first_q.display_order,
                is_follow_up=False,
            )
        )
        db.commit()
        db.refresh(session)
    else:
        greeting_turn = next((t for t in session.turns if t.turn_type == "greeting"), None)
        greeting_text = greeting_turn.message_text if greeting_turn else "Welcome back to your interview."

    current_q = next(
        (q for q in ordered_questions if q.display_order == session.current_question_order),
        ordered_questions[0],
    )

    return LiveStartResponse(
        success=True,
        session_id=session.id,
        status=session.status,
        current_question_order=session.current_question_order,
        total_questions=total_questions,
        greeting_text=greeting_text,
        current_question_text=current_q.question_text,
        turns=[_turn_to_response(t) for t in session.turns],
    )


@router.post("/{session_id}/live/turn", response_model=LiveTurnResponse)
def submit_live_interview_turn(
    session_id: int,
    payload: LiveTurnRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> LiveTurnResponse:
    """Process a candidate's confirmed answer, respond via Gemini, and advance the interview."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    _assert_session_access(session, current_user)

    if session.status == "completed":
        raise HTTPException(
            status_code=409,
            detail="This interview session is already completed.",
        )

    ordered_questions = sorted(session.questions, key=lambda q: q.display_order)
    if not ordered_questions:
        raise HTTPException(status_code=400, detail="Interview session has no questions.")

    total_questions = len(ordered_questions)
    current_q = next(
        (q for q in ordered_questions if q.display_order == session.current_question_order),
        ordered_questions[-1],
    )

    profile_data = _profile_record_to_extraction(session.candidate_profile)
    can_follow_up = session.follow_ups_used < MAX_FOLLOW_UPS_PER_QUESTION
    has_next_question = current_q.display_order < total_questions

    recent_turns = [
        {"speaker": t.speaker, "message_text": t.message_text}
        for t in session.turns
    ]

    try:
        decision = evaluate_live_turn_and_respond(
            profile_data,
            target_role=session.target_role or "Software Engineer",
            difficulty=session.difficulty,
            current_question=current_q.question_text,
            recent_turns=recent_turns,
            candidate_answer=payload.answer_text,
            can_follow_up=can_follow_up,
            has_next_question=has_next_question,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    # Save candidate answer turn
    db.add(
        InterviewTurn(
            session_id=session.id,
            question_id=current_q.id,
            speaker="candidate",
            message_text=payload.answer_text,
            turn_type="answer",
            question_order=current_q.display_order,
            is_follow_up=False,
        )
    )

    is_follow_up = bool(
        decision.should_follow_up
        and can_follow_up
        and decision.follow_up_question
        and decision.follow_up_question.strip()
    )

    if is_follow_up:
        follow_up_text = decision.follow_up_question.strip()
        ai_reply_text = f"{decision.acknowledgment_and_response.strip()} {follow_up_text}"
        session.follow_ups_used += 1
        session.status = "in_progress"

        db.add(
            InterviewTurn(
                session_id=session.id,
                question_id=current_q.id,
                speaker="ai",
                message_text=ai_reply_text,
                turn_type="follow_up",
                question_order=current_q.display_order,
                is_follow_up=True,
            )
        )
        db.commit()
        db.refresh(session)

        return LiveTurnResponse(
            success=True,
            session_id=session.id,
            status=session.status,
            current_question_order=session.current_question_order,
            total_questions=total_questions,
            is_completed=False,
            is_follow_up=True,
            ai_reply_text=ai_reply_text,
            next_question_text=follow_up_text,
            turns=[_turn_to_response(t) for t in session.turns],
        )

    # Advance to next question or complete interview
    next_q = next(
        (q for q in ordered_questions if q.display_order > current_q.display_order),
        None,
    )

    if next_q is not None:
        session.current_question_order = next_q.display_order
        session.follow_ups_used = 0
        session.status = "in_progress"
        ai_reply_text = f"{decision.acknowledgment_and_response.strip()} Next question: {next_q.question_text}"

        db.add(
            InterviewTurn(
                session_id=session.id,
                question_id=next_q.id,
                speaker="ai",
                message_text=ai_reply_text,
                turn_type="question",
                question_order=next_q.display_order,
                is_follow_up=False,
            )
        )
        db.commit()
        db.refresh(session)

        return LiveTurnResponse(
            success=True,
            session_id=session.id,
            status=session.status,
            current_question_order=session.current_question_order,
            total_questions=total_questions,
            is_completed=False,
            is_follow_up=False,
            ai_reply_text=ai_reply_text,
            next_question_text=next_q.question_text,
            turns=[_turn_to_response(t) for t in session.turns],
        )

    # Complete interview
    closing_message = (
        f"{decision.acknowledgment_and_response.strip()} "
        "Thank you for completing your Cogniview interview! Your responses have been saved."
    )
    session.status = "completed"
    session.follow_ups_used = 0

    db.add(
        InterviewTurn(
            session_id=session.id,
            question_id=None,
            speaker="ai",
            message_text=closing_message,
            turn_type="closing",
            question_order=total_questions,
            is_follow_up=False,
        )
    )
    db.commit()
    db.refresh(session)

    return LiveTurnResponse(
        success=True,
        session_id=session.id,
        status=session.status,
        current_question_order=session.current_question_order,
        total_questions=total_questions,
        is_completed=True,
        is_follow_up=False,
        ai_reply_text=closing_message,
        next_question_text=None,
        turns=[_turn_to_response(t) for t in session.turns],
    )


@router.post("/{session_id}/live/end", response_model=LiveEndResponse)
def end_live_interview(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> LiveEndResponse:
    """End an interview session early and save a closing AI turn."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    _assert_session_access(session, current_user)

    closing_message = "Thank you for participating. Your interview session has been ended and your responses are saved."
    if session.status != "completed":
        session.status = "completed"
        db.add(
            InterviewTurn(
                session_id=session.id,
                question_id=None,
                speaker="ai",
                message_text=closing_message,
                turn_type="closing",
                question_order=session.current_question_order,
                is_follow_up=False,
            )
        )
        db.commit()
        db.refresh(session)
    else:
        existing_closing = next((t for t in reversed(session.turns) if t.turn_type == "closing"), None)
        if existing_closing:
            closing_message = existing_closing.message_text

    return LiveEndResponse(
        success=True,
        session_id=session.id,
        status=session.status,
        closing_message=closing_message,
        turns=[_turn_to_response(t) for t in session.turns],
    )


@router.get("/{session_id}/evaluation", response_model=InterviewEvaluationResponse)
def get_interview_evaluation(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> InterviewEvaluationResponse:
    """Retrieve a persisted AI evaluation for an interview session."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    _assert_session_access(session, current_user)

    if not session.evaluation_json or session.overall_score is None:
        raise HTTPException(status_code=404, detail="No evaluation has been generated for this session yet.")

    evaluation = InterviewEvaluationResult.model_validate_json(session.evaluation_json)
    return InterviewEvaluationResponse(
        success=True,
        session_id=session.id,
        status=session.status,
        overall_score=float(session.overall_score),
        evaluation=evaluation,
    )


@router.post("/{session_id}/evaluate", response_model=InterviewEvaluationResponse)
def evaluate_completed_interview(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> InterviewEvaluationResponse:
    """Evaluate actual submitted answers via Gemini and persist score + feedback."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    _assert_session_access(session, current_user)

    candidate_turns = [
        t for t in session.turns if t.speaker == "candidate" and (t.message_text or "").strip()
    ]
    if not candidate_turns:
        raise HTTPException(
            status_code=400,
            detail="Cannot evaluate an interview session with no submitted candidate answers.",
        )

    questions_payload = [
        {
            "display_order": q.display_order,
            "question_type": q.question_type,
            "question_text": q.question_text,
        }
        for q in sorted(session.questions, key=lambda q: q.display_order)
    ]
    turns_payload = [
        {
            "speaker": t.speaker,
            "question_order": t.question_order,
            "message_text": t.message_text,
        }
        for t in session.turns
    ]

    try:
        result = evaluate_interview_session(
            target_role=session.target_role or "Software Engineer",
            difficulty=session.difficulty,
            questions=questions_payload,
            turns=turns_payload,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    session.overall_score = float(result.overall_score)
    session.evaluation_json = json.dumps(result.model_dump())
    db.commit()
    db.refresh(session)

    return InterviewEvaluationResponse(
        success=True,
        session_id=session.id,
        status=session.status,
        overall_score=float(session.overall_score),
        evaluation=result,
    )
