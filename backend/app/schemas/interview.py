from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, Field, field_validator, model_validator

InterviewMode = Literal["live_video", "chatbot_technical"]
InterviewDifficulty = Literal["Beginner", "Intermediate", "Advanced"]
ProgrammingLanguage = Literal["Python", "Java", "C", "C++", "JavaScript"]
QuestionType = Literal["technical", "resume_project", "behavioral", "mcq", "coding"]
IntegrityEventType = Literal[
    "tab_switch",
    "window_blur",
    "camera_stopped",
    "mic_muted",
    "fullscreen_exit",
    "other",
]


class CodingTestCase(BaseModel):
    """Input/output pair for a coding challenge test case."""

    input: str = Field(..., max_length=1000)
    expected_output: str = Field(..., max_length=1000)


class GeneratedQuestionItem(BaseModel):
    """Single interview question schema validated from Gemini JSON output."""

    question_text: str = Field(..., min_length=5, max_length=2000)
    question_type: QuestionType
    difficulty: InterviewDifficulty
    topic: str = Field(..., min_length=2, max_length=128)
    mcq_choices: Optional[List[str]] = None
    coding_test_cases: Optional[List[CodingTestCase]] = None


class GeneratedQuestionsPayload(BaseModel):
    """Wrapper schema for Gemini question generation output."""

    questions: List[GeneratedQuestionItem] = Field(..., min_length=1)


class InterviewCreateRequest(BaseModel):
    """Request payload to configure an interview session and generate questions."""

    candidate_profile_id: int = Field(..., gt=0)
    target_role: str = Field(..., min_length=2, max_length=255)
    experience_level: str = Field(..., min_length=2, max_length=64)
    mode: InterviewMode
    difficulty: InterviewDifficulty
    duration_minutes: int = Field(..., ge=10, le=120)
    question_count: int = Field(..., ge=1, le=15)
    programming_language: Optional[ProgrammingLanguage] = None
    topics: List[str] = Field(default_factory=list, max_length=15)

    @field_validator("target_role", "experience_level")
    @classmethod
    def _strip_required(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Field must contain at least 2 non-whitespace characters.")
        return cleaned

    @field_validator("topics")
    @classmethod
    def _clean_topics(cls, values: List[str]) -> List[str]:
        return [item.strip() for item in values if isinstance(item, str) and item.strip()]

    @model_validator(mode="after")
    def _validate_mode_requirements(self):
        if self.mode == "chatbot_technical" and self.programming_language is None:
            raise ValueError("Programming language is required for Chatbot Technical Interview mode.")
        return self


class InterviewQuestionResponse(BaseModel):
    """Persisted interview question returned by the API."""

    id: int
    session_id: int
    question_text: str
    question_type: QuestionType
    difficulty: InterviewDifficulty
    topic: str
    display_order: int
    mcq_choices: Optional[List[str]] = None
    coding_test_cases: Optional[List[CodingTestCase]] = None


class InterviewSessionResponse(BaseModel):
    """Full interview session details including generated questions."""

    success: bool
    id: int
    candidate_profile_id: int
    target_role: str
    experience_level: str
    mode: InterviewMode
    difficulty: InterviewDifficulty
    duration_minutes: int
    question_count: int
    programming_language: Optional[str] = None
    topics: List[str]
    status: str
    overall_score: Optional[float] = None
    created_at: datetime
    updated_at: datetime
    questions: List[InterviewQuestionResponse] = Field(default_factory=list)


class InterviewHistoryItem(BaseModel):
    """Summary item for the interview history list."""

    id: int
    candidate_profile_id: int
    candidate_name: Optional[str] = None
    target_role: str
    mode: str
    difficulty: str
    duration_minutes: int
    question_count: int
    programming_language: Optional[str] = None
    status: str
    overall_score: Optional[float] = None
    created_at: datetime


class InterviewHistoryResponse(BaseModel):
    """List of interview sessions ordered from newest to oldest."""

    success: bool
    sessions: List[InterviewHistoryItem]


class IntegrityEventCreateRequest(BaseModel):
    """Request payload to record a transparent, advisory integrity event."""

    event_type: IntegrityEventType
    details: Optional[str] = Field(default=None, max_length=500)


class IntegrityEventResponse(BaseModel):
    """Persisted integrity event with explicit advisory framing."""

    success: bool
    id: int
    session_id: int
    event_type: str
    details: Optional[str] = None
    occurred_at: datetime
    advisory_note: str
