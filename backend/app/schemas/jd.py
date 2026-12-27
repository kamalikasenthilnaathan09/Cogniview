from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class JobMatchRequest(BaseModel):
    """Request body for matching a saved candidate profile against a job description."""

    job_title: Optional[str] = Field(default=None, max_length=200)
    company_name: Optional[str] = Field(default=None, max_length=200)
    job_description: str = Field(..., min_length=30, max_length=25000)
    profile_id: Optional[int] = Field(default=None, ge=1)

    @field_validator("job_title", "company_name")
    @classmethod
    def _clean_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None

    @field_validator("job_description")
    @classmethod
    def _validate_job_description(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 30:
            raise ValueError(
                "Please enter a job description of at least 30 characters."
            )
        return stripped


class JobMatchResult(BaseModel):
    """Structured AI job-match evaluation validated from Gemini JSON output."""

    match_score: int = Field(..., ge=0, le=100)
    match_score_explanation: str = Field(..., min_length=1)
    matching_skills: List[str] = Field(default_factory=list)
    missing_required_skills: List[str] = Field(default_factory=list)
    partially_matching_skills: List[str] = Field(default_factory=list)
    experience_compatibility: str = Field(..., min_length=1)
    education_compatibility: str = Field(..., min_length=1)
    candidate_strengths: List[str] = Field(default_factory=list)
    identified_gaps: List[str] = Field(default_factory=list)
    resume_improvement_suggestions: List[str] = Field(default_factory=list)
    interview_preparation_topics: List[str] = Field(default_factory=list)
    disclaimer: str = Field(..., min_length=1)


class JobMatchResponse(BaseModel):
    """API response returned after comparing a candidate profile with a job description."""

    success: bool = True
    profile_id: int
    candidate_name: Optional[str] = None
    job_title: Optional[str] = None
    company_name: Optional[str] = None
    match: JobMatchResult
