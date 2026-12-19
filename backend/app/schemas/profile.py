from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator

ExperienceLevel = Literal[
    "Entry-Level / Intern",
    "Junior",
    "Mid-Level",
    "Senior",
    "Lead / Principal",
    "Not Specified",
]


def _clean_string_list(values: Optional[List[str]]) -> Optional[List[str]]:
    if values is None:
        return None
    cleaned = [item.strip() for item in values if isinstance(item, str) and item.strip()]
    for item in cleaned:
        if len(item) > 500:
            raise ValueError("Each list entry must be 500 characters or fewer.")
    return cleaned


class CandidateProfileExtraction(BaseModel):
    """Structured candidate profile validated from Gemini JSON output."""

    candidate_name: Optional[str] = None
    headline: Optional[str] = None
    experience_level: ExperienceLevel = "Not Specified"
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


class ProfileUpdateRequest(BaseModel):
    """Request body for updating an extracted candidate profile."""

    candidate_name: Optional[str] = Field(default=None, max_length=255)
    headline: Optional[str] = Field(default=None, max_length=255)
    experience_level: Optional[ExperienceLevel] = None
    years_of_experience: Optional[float] = Field(default=None, ge=0, le=60)
    skills: Optional[List[str]] = Field(default=None, max_length=100)
    projects: Optional[List[str]] = Field(default=None, max_length=50)
    education: Optional[List[str]] = Field(default=None, max_length=30)
    suggested_focus_areas: Optional[List[str]] = Field(default=None, max_length=30)
    summary: Optional[str] = Field(default=None, min_length=1, max_length=4000)

    @field_validator("candidate_name", "headline")
    @classmethod
    def _strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None

    @field_validator("summary")
    @classmethod
    def _validate_summary(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Summary cannot be empty.")
        return stripped

    @field_validator("skills", "projects", "education", "suggested_focus_areas")
    @classmethod
    def _validate_lists(cls, value: Optional[List[str]]) -> Optional[List[str]]:
        return _clean_string_list(value)


class CandidateProfileResponse(BaseModel):
    """API response returned after persisting or updating a structured candidate profile."""

    success: bool
    profile_id: int
    profile: CandidateProfileExtraction
    source_filename: Optional[str] = None
    source_file_type: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
