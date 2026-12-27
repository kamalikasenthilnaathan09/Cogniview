from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator

ResumeTemplateId = Literal[
    "classic",
    "modern",
    "compact",
    "minimalist",
    "modern-creative",
    "professional",
    "student-fresher",
    "elegant",
    "technology",
]


class ResumeExperienceItem(BaseModel):
    """Single work experience entry in the ATS resume."""

    role: str = Field(default="", max_length=200)
    company: str = Field(default="", max_length=200)
    duration: str = Field(default="", max_length=120)
    bullets: List[str] = Field(default_factory=list, max_length=15)


class ResumeProjectItem(BaseModel):
    """Single project entry in the ATS resume."""

    name: str = Field(default="", max_length=200)
    technologies: str = Field(default="", max_length=250)
    bullets: List[str] = Field(default_factory=list, max_length=15)


class ResumeEducationItem(BaseModel):
    """Single education entry in the ATS resume."""

    degree: str = Field(default="", max_length=250)
    institution: str = Field(default="", max_length=250)
    year: str = Field(default="", max_length=80)


class AtsResumeDocument(BaseModel):
    """Structured ATS-friendly resume content (editable and exportable)."""

    full_name: str = Field(default="", max_length=200)
    email: str = Field(default="", max_length=255)
    phone: str = Field(default="", max_length=80)
    location: str = Field(default="", max_length=160)
    linkedin_or_portfolio: str = Field(default="", max_length=255)
    photo_data_url: str = Field(default="", max_length=2000000)
    headline: str = Field(default="", max_length=255)
    summary: str = Field(default="", max_length=4000)
    skills: List[str] = Field(default_factory=list, max_length=100)
    experience: List[ResumeExperienceItem] = Field(default_factory=list, max_length=20)
    projects: List[ResumeProjectItem] = Field(default_factory=list, max_length=20)
    education: List[ResumeEducationItem] = Field(default_factory=list, max_length=15)
    certifications: List[str] = Field(default_factory=list, max_length=30)

    @field_validator("skills", "certifications")
    @classmethod
    def _clean_list(cls, values: List[str]) -> List[str]:
        return [item.strip() for item in values if isinstance(item, str) and item.strip()]


class ResumeBuilderGenerateRequest(BaseModel):
    """Request body for generating an ATS resume from the user's saved profile."""

    profile_id: Optional[int] = Field(default=None, ge=1)
    target_role: Optional[str] = Field(default=None, max_length=200)

    @field_validator("target_role")
    @classmethod
    def _clean_target_role(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class ResumeBuilderGenerateResponse(BaseModel):
    """Response body containing the AI-generated ATS resume structure."""

    success: bool = True
    profile_id: int
    resume: AtsResumeDocument


class ResumeExportRequest(BaseModel):
    """Request body for exporting the edited ATS resume as PDF or DOCX."""

    template: ResumeTemplateId = "classic"
    resume: AtsResumeDocument


class GeminiResumeExperienceItem(BaseModel):
    role: str = ""
    company: str = ""
    duration: str = ""
    bullets: List[str] = Field(default_factory=list)


class GeminiResumeProjectItem(BaseModel):
    name: str = ""
    technologies: str = ""
    bullets: List[str] = Field(default_factory=list)


class GeminiResumeEducationItem(BaseModel):
    degree: str = ""
    institution: str = ""
    year: str = ""


class GeminiAtsResumeOutput(BaseModel):
    """Lightweight schema without max_length bounds for Gemini structured decoding."""

    full_name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    linkedin_or_portfolio: str = ""
    headline: str = ""
    summary: str = ""
    skills: List[str] = Field(default_factory=list)
    experience: List[GeminiResumeExperienceItem] = Field(default_factory=list)
    projects: List[GeminiResumeProjectItem] = Field(default_factory=list)
    education: List[GeminiResumeEducationItem] = Field(default_factory=list)
    certifications: List[str] = Field(default_factory=list)
