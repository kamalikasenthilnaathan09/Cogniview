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


class InterviewTurnResponse(BaseModel):
    """Single conversational turn in a live interview session."""

    id: int
    session_id: int
    question_id: Optional[int] = None
    speaker: Literal["ai", "candidate"]
    message_text: str
    turn_type: Literal["greeting", "question", "follow_up", "answer", "closing"]
    question_order: int
    is_follow_up: bool
    created_at: datetime


class LiveConversationDecision(BaseModel):
    """Structured Gemini decision for responding to a candidate's live answer."""

    acknowledgment_and_response: str = Field(..., min_length=5, max_length=1500)
    should_follow_up: bool
    follow_up_question: Optional[str] = Field(default=None, max_length=1000)


class LiveStartResponse(BaseModel):
    """Response when starting or resuming a live AI interview conversation."""

    success: bool
    session_id: int
    status: str
    current_question_order: int
    total_questions: int
    greeting_text: str
    current_question_text: str
    turns: List[InterviewTurnResponse]


class LiveTurnRequest(BaseModel):
    """Candidate's confirmed spoken/typed answer for the current question."""

    answer_text: str = Field(..., min_length=1, max_length=8000)

    @field_validator("answer_text")
    @classmethod
    def _validate_non_empty_answer(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Answer cannot be empty.")
        return cleaned


class LiveTurnResponse(BaseModel):
    """Backend response after evaluating a candidate answer and advancing the interview."""

    success: bool
    session_id: int
    status: str
    current_question_order: int
    total_questions: int
    is_completed: bool
    is_follow_up: bool
    ai_reply_text: str
    next_question_text: Optional[str] = None
    turns: List[InterviewTurnResponse]


class LiveEndResponse(BaseModel):
    """Response when ending a live interview session."""

    success: bool
    session_id: int
    status: str
    closing_message: str
    turns: List[InterviewTurnResponse]


class GeminiQuestionEvaluationOutput(BaseModel):
    """Lightweight per-question evaluation schema for Gemini structured decoding."""

    question_order: int
    score: int
    feedback: str
    answered_well: str = ""
    missing_or_incorrect: str = ""
    improvement_tip: str = ""


class QuestionEvaluationItem(BaseModel):
    """Validated per-question evaluation paired with the actual question and submitted answer."""

    question_order: int = Field(..., ge=1)
    question_text: str = Field(..., min_length=1)
    candidate_answer: str = Field(..., min_length=1)
    score: int = Field(..., ge=0, le=100)
    feedback: str = Field(..., min_length=1)
    answered_well: str = ""
    missing_or_incorrect: str = ""
    improvement_tip: str = ""


class GeminiInterviewEvaluationOutput(BaseModel):
    """Lightweight schema without max_length bounds for Gemini structured decoding."""

    overall_score: int
    technical_knowledge_score: int
    communication_score: int
    relevance_score: int
    problem_solving_score: Optional[int] = None
    summary: str
    strengths: List[str] = Field(default_factory=list)
    areas_for_improvement: List[str] = Field(default_factory=list)
    preparation_suggestions: List[str] = Field(default_factory=list)
    question_evaluations: List[GeminiQuestionEvaluationOutput] = Field(default_factory=list)


class InterviewEvaluationResult(BaseModel):
    """Validated structured evaluation generated from actual candidate answers."""

    overall_score: int = Field(..., ge=0, le=100)
    technical_knowledge_score: int = Field(..., ge=0, le=100)
    communication_score: int = Field(..., ge=0, le=100)
    relevance_score: int = Field(..., ge=0, le=100)
    problem_solving_score: Optional[int] = Field(default=None, ge=0, le=100)
    performance_level: Optional[str] = None
    questions_answered: Optional[int] = Field(default=None, ge=0)
    total_questions: Optional[int] = Field(default=None, ge=0)
    summary: str = Field(..., min_length=1)
    strengths: List[str] = Field(default_factory=list)
    areas_for_improvement: List[str] = Field(default_factory=list)
    preparation_suggestions: List[str] = Field(default_factory=list)
    question_evaluations: List[QuestionEvaluationItem] = Field(default_factory=list)


class InterviewEvaluationResponse(BaseModel):
    """Response returning persisted AI evaluation results for an interview session."""

    success: bool = True
    session_id: int
    status: str
    overall_score: float
    evaluation: InterviewEvaluationResult
