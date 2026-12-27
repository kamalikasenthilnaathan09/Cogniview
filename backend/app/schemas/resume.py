from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class ResumeParseResponse(BaseModel):
    """Response payload returned after extracting text from a resume."""

    success: bool
    filename: str
    file_type: Literal["pdf", "docx"]
    extracted_text: str
    character_count: int
    page_count: Optional[int] = None


class ResumeAnalysisRequest(BaseModel):
    """Request payload for AI evaluation of extracted resume text."""

    resume_text: str = Field(..., min_length=20, max_length=100000)
    filename: Optional[str] = None
    file_type: Optional[Literal["pdf", "docx"]] = None


class ResumeAnalysisSectionFeedback(BaseModel):
    """Evaluation feedback for a specific resume section or quality dimension."""

    section_name: str = Field(..., min_length=2, max_length=120)
    rating: Literal["Strong", "Good", "Needs Improvement", "Missing"]
    observations: str = Field(..., min_length=5, max_length=1000)
    recommendation: str = Field(..., min_length=5, max_length=1000)
    example_wording: Optional[str] = Field(default=None, max_length=800)


class ResumeAnalysisResult(BaseModel):
    """Structured AI resume quality analysis validated from Gemini output."""

    overall_score: int = Field(..., ge=0, le=100)
    scoring_explanation: str = Field(..., min_length=10, max_length=1500)
    strengths: List[str] = Field(default_factory=list)
    weaknesses_and_missing: List[str] = Field(default_factory=list)
    section_evaluations: List[ResumeAnalysisSectionFeedback] = Field(..., min_length=1)
    improvement_recommendations: List[str] = Field(default_factory=list)
    fact_confirmation_note: str = Field(..., min_length=10, max_length=500)


class ResumeAnalysisResponse(BaseModel):
    """API response returned after analyzing extracted resume text."""

    success: bool
    filename: Optional[str] = None
    file_type: Optional[Literal["pdf", "docx"]] = None
    analysis: ResumeAnalysisResult
