import json

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.database import get_db
from app.db.models import CandidateProfile, User
from app.schemas.profile import CandidateProfileExtraction
from app.schemas.resume_builder import (
    ResumeBuilderGenerateRequest,
    ResumeBuilderGenerateResponse,
    ResumeExportRequest,
)
from app.services.gemini_service import GeminiServiceError, generate_ats_resume
from app.services.resume_exporter import (
    build_resume_docx,
    build_resume_pdf,
    safe_resume_filename,
)

router = APIRouter(tags=["ATS Resume Builder"])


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


@router.post("/generate", response_model=ResumeBuilderGenerateResponse)
def generate_resume_draft(
    payload: ResumeBuilderGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ResumeBuilderGenerateResponse:
    """Generate an ATS-friendly structured resume from the user's saved candidate profile."""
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
        resume_doc = generate_ats_resume(
            profile,
            user_full_name=current_user.full_name,
            user_email=current_user.email,
            target_role=payload.target_role,
        )
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return ResumeBuilderGenerateResponse(
        success=True,
        profile_id=record.id,
        resume=resume_doc,
    )


@router.post("/export/docx")
def export_resume_docx(
    payload: ResumeExportRequest,
    _current_user: User = Depends(get_current_user),
) -> Response:
    """Export the edited ATS resume as a valid .docx file."""
    docx_bytes = build_resume_docx(payload.resume, payload.template)
    filename = safe_resume_filename(payload.resume.full_name, payload.template, "docx")
    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/export/pdf")
def export_resume_pdf(
    payload: ResumeExportRequest,
    _current_user: User = Depends(get_current_user),
) -> Response:
    """Export the edited ATS resume as a valid .pdf file."""
    pdf_bytes = build_resume_pdf(payload.resume, payload.template)
    filename = safe_resume_filename(payload.resume.full_name, payload.template, "pdf")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
