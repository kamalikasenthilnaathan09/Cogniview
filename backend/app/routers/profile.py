import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import CandidateProfile
from app.schemas.profile import (
    CandidateProfileExtraction,
    CandidateProfileResponse,
    ProfileExtractRequest,
)
from app.services.gemini_service import GeminiServiceError, extract_candidate_profile

router = APIRouter(tags=["Profiles"])


def _model_to_response(record: CandidateProfile) -> CandidateProfileResponse:
    extraction = CandidateProfileExtraction(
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
    return CandidateProfileResponse(
        success=True,
        profile_id=record.id,
        profile=extraction,
        source_filename=record.source_filename,
        source_file_type=record.source_file_type,
        created_at=record.created_at,
    )


@router.post("/extract", response_model=CandidateProfileResponse)
def create_candidate_profile(
    payload: ProfileExtractRequest,
    db: Session = Depends(get_db),
) -> CandidateProfileResponse:
    """Extract a structured candidate profile from resume text and persist it in SQLite."""
    try:
        extracted = extract_candidate_profile(payload.resume_text)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    record = CandidateProfile(
        candidate_name=extracted.candidate_name,
        headline=extracted.headline,
        experience_level=extracted.experience_level,
        years_of_experience=extracted.years_of_experience,
        skills_json=json.dumps(extracted.skills),
        projects_json=json.dumps(extracted.projects),
        education_json=json.dumps(extracted.education),
        focus_areas_json=json.dumps(extracted.suggested_focus_areas),
        summary=extracted.summary,
        source_filename=payload.filename,
        source_file_type=payload.file_type,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return _model_to_response(record)


@router.get("/{profile_id}", response_model=CandidateProfileResponse)
def get_candidate_profile(
    profile_id: int,
    db: Session = Depends(get_db),
) -> CandidateProfileResponse:
    """Fetch a previously extracted candidate profile by ID."""
    record = db.query(CandidateProfile).filter(CandidateProfile.id == profile_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Candidate profile not found.")
    return _model_to_response(record)
