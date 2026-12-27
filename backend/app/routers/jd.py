import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.database import get_db
from app.db.models import CandidateProfile, User
from app.schemas.jd import JobMatchRequest, JobMatchResponse
from app.schemas.profile import CandidateProfileExtraction
from app.services.gemini_service import GeminiServiceError, analyze_job_match

router = APIRouter(tags=["Job Description Matching"])


def _record_to_extraction(record: CandidateProfile) -> CandidateProfileExtraction:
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


@router.post("/match", response_model=JobMatchResponse)
def match_job_description(
    payload: JobMatchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobMatchResponse:
    """Compare the authenticated user's saved candidate profile against a job description."""
    if payload.profile_id is not None:
        record = (
            db.query(CandidateProfile)
            .filter(CandidateProfile.id == payload.profile_id)
            .first()
        )
        if not record:
            raise HTTPException(
                status_code=404,
                detail="The requested candidate profile could not be found.",
            )
        if record.user_id != current_user.id:
            raise HTTPException(
                status_code=403,
                detail="You do not have permission to access this profile.",
            )
    else:
        record = (
            db.query(CandidateProfile)
            .filter(CandidateProfile.user_id == current_user.id)
            .order_by(CandidateProfile.updated_at.desc(), CandidateProfile.id.desc())
            .first()
        )
        if not record:
            raise HTTPException(
                status_code=404,
                detail="No saved candidate profile found. Please analyze your resume in Resume Analyzer first.",
            )

    profile = _record_to_extraction(record)

    try:
        match_result = analyze_job_match(
            profile,
            job_description=payload.job_description,
            job_title=payload.job_title,
            company_name=payload.company_name,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return JobMatchResponse(
        success=True,
        profile_id=record.id,
        candidate_name=record.candidate_name,
        job_title=payload.job_title,
        company_name=payload.company_name,
        match=match_result,
    )
