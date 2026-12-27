from datetime import datetime, timezone
import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_optional_current_user
from app.db.database import get_db
from app.db.models import CandidateProfile, User
from app.schemas.profile import (
    CandidateProfileExtraction,
    CandidateProfileResponse,
    ProfileExtractRequest,
    ProfileUpdateRequest,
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
        updated_at=record.updated_at,
    )


def _assert_profile_access(record: CandidateProfile, current_user: Optional[User]) -> None:
    if record.user_id is not None:
        if not current_user or record.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="You do not have permission to access this profile.")


@router.post("/extract", response_model=CandidateProfileResponse)
def create_candidate_profile(
    payload: ProfileExtractRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> CandidateProfileResponse:
    """Extract a structured candidate profile from resume text and persist it in SQLite."""
    try:
        extracted = extract_candidate_profile(payload.resume_text)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    record = CandidateProfile(
        user_id=current_user.id if current_user else None,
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


@router.get("/latest", response_model=CandidateProfileResponse)
def get_latest_candidate_profile(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> CandidateProfileResponse:
    """Fetch the most recently saved candidate profile for the current user."""
    query = db.query(CandidateProfile)
    if current_user:
        query = query.filter(CandidateProfile.user_id == current_user.id)
    else:
        query = query.filter(CandidateProfile.user_id.is_(None))

    record = (
        query.order_by(CandidateProfile.updated_at.desc(), CandidateProfile.id.desc())
        .first()
    )
    if not record:
        raise HTTPException(
            status_code=404,
            detail="No saved candidate profile found. Please analyze your resume first.",
        )
    return _model_to_response(record)


@router.get("/{profile_id}", response_model=CandidateProfileResponse)
def get_candidate_profile(
    profile_id: int,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> CandidateProfileResponse:
    """Fetch a previously extracted candidate profile by ID."""
    record = db.query(CandidateProfile).filter(CandidateProfile.id == profile_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Candidate profile not found.")
    _assert_profile_access(record, current_user)
    return _model_to_response(record)


@router.patch("/{profile_id}", response_model=CandidateProfileResponse)
def update_candidate_profile(
    profile_id: int,
    payload: ProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
) -> CandidateProfileResponse:
    """Update editable fields of a stored candidate profile."""
    record = db.query(CandidateProfile).filter(CandidateProfile.id == profile_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Candidate profile not found.")
    _assert_profile_access(record, current_user)

    fields_set = payload.model_fields_set

    if "candidate_name" in fields_set:
        record.candidate_name = payload.candidate_name
    if "headline" in fields_set:
        record.headline = payload.headline
    if "experience_level" in fields_set and payload.experience_level is not None:
        record.experience_level = payload.experience_level
    if "years_of_experience" in fields_set:
        record.years_of_experience = payload.years_of_experience
    if "skills" in fields_set and payload.skills is not None:
        record.skills_json = json.dumps(payload.skills)
    if "projects" in fields_set and payload.projects is not None:
        record.projects_json = json.dumps(payload.projects)
    if "education" in fields_set and payload.education is not None:
        record.education_json = json.dumps(payload.education)
    if "suggested_focus_areas" in fields_set and payload.suggested_focus_areas is not None:
        record.focus_areas_json = json.dumps(payload.suggested_focus_areas)
    if "summary" in fields_set and payload.summary is not None:
        record.summary = payload.summary

    record.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(record)

    return _model_to_response(record)
