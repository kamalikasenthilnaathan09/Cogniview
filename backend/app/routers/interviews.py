import json
from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import CandidateProfile, IntegrityEvent, InterviewQuestion, InterviewSession
from app.schemas.interview import (
    CodingTestCase,
    IntegrityEventCreateRequest,
    IntegrityEventResponse,
    InterviewCreateRequest,
    InterviewHistoryItem,
    InterviewHistoryResponse,
    InterviewQuestionResponse,
    InterviewSessionResponse,
)
from app.schemas.profile import CandidateProfileExtraction
from app.services.gemini_service import GeminiServiceError, generate_interview_questions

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


@router.post("", response_model=InterviewSessionResponse, status_code=201)
def create_interview_session(
    payload: InterviewCreateRequest,
    db: Session = Depends(get_db),
) -> InterviewSessionResponse:
    """Create a configured interview session and generate personalized questions."""
    profile_record = (
        db.query(CandidateProfile)
        .filter(CandidateProfile.id == payload.candidate_profile_id)
        .first()
    )
    if not profile_record:
        raise HTTPException(status_code=404, detail="Candidate profile not found.")

    profile_data = _profile_record_to_extraction(profile_record)

    try:
        generated = generate_interview_questions(
            profile_data,
            target_role=payload.target_role,
            experience_level=payload.experience_level,
            mode=payload.mode,
            difficulty=payload.difficulty,
            question_count=payload.question_count,
            programming_language=payload.programming_language,
            topics=payload.topics,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    session = InterviewSession(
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
def list_interview_history(db: Session = Depends(get_db)) -> InterviewHistoryResponse:
    """Retrieve persisted interview sessions ordered from newest to oldest."""
    sessions = (
        db.query(InterviewSession)
        .order_by(InterviewSession.created_at.desc(), InterviewSession.id.desc())
        .all()
    )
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
) -> InterviewSessionResponse:
    """Retrieve an interview session configuration and its generated questions."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    return _session_to_response(session)


@router.post("/{session_id}/integrity-events", response_model=IntegrityEventResponse, status_code=201)
def record_integrity_event(
    session_id: int,
    payload: IntegrityEventCreateRequest,
    db: Session = Depends(get_db),
) -> IntegrityEventResponse:
    """Record a transparent, advisory integrity event for an interview session."""
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")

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
