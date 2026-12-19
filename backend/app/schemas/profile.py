from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class CandidateProfileExtraction(BaseModel):
    """Structured candidate profile validated from Gemini JSON output."""

    candidate_name: Optional[str] = None
    headline: Optional[str] = None
    experience_level: Literal[
        "Entry-Level / Intern",
        "Junior",
        "Mid-Level",
        "Senior",
        "Lead / Principal",
        "Not Specified",
    ] = "Not Specified"
    years_of_experience: Optional[float] = Field(default=None, ge=0, le=60)
    skills: List[str] = Field(default_factory=list)
    projects: List[str] = Field(default_factory=list)
    education: List[str] = Field(default_factory=list)
    suggested_focus_areas: List[str] = Field(default_factory=list)
    summary: str = Field(..., min_length=1)


class ProfileExtractRequest(BaseModel):
    """Request body for extracting a candidate profile from resume text."""

    resume_text: str = Field(..., min_length=20, max_length=100000)
    filename: Optional[str] = None
    file_type: Optional[Literal["pdf", "docx"]] = None


class CandidateProfileResponse(BaseModel):
    """API response returned after persisting a structured candidate profile."""

    success: bool
    profile_id: int
    profile: CandidateProfileExtraction
    source_filename: Optional[str] = None
    source_file_type: Optional[str] = None
    created_at: datetime
