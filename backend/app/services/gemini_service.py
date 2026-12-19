import json
import logging
from typing import List, Optional, Type, TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.core.config import settings
from app.schemas.interview import (
    GeneratedQuestionItem,
    GeneratedQuestionsPayload,
    InterviewDifficulty,
    InterviewMode,
)
from app.schemas.profile import CandidateProfileExtraction

logger = logging.getLogger(__name__)

_PLACEHOLDER_KEYS = {"", "your_gemini_api_key_here", "changeme"}
T = TypeVar("T", bound=BaseModel)


class GeminiServiceError(Exception):
    """Raised when Gemini AI calls fail or configuration is missing."""

    def __init__(self, status_code: int, detail: str) -> None:
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


def _get_gemini_client(api_key: Optional[str] = None) -> genai.Client:
    key = (api_key if api_key is not None else settings.GEMINI_API_KEY).strip()
    if key.lower() in _PLACEHOLDER_KEYS:
        raise GeminiServiceError(
            status_code=503,
            detail="Gemini API key is not configured. Please set GEMINI_API_KEY in backend/.env.",
        )
    return genai.Client(api_key=key)


def _call_gemini_json(
    prompt: str,
    response_schema: Type[T],
    *,
    temperature: float = 0.2,
    invalid_message: str = "The AI service returned an invalid response format.",
    client: Optional[genai.Client] = None,
) -> T:
    """Shared helper to call Gemini with structured JSON schema validation."""
    active_client = client if client is not None else _get_gemini_client()

    try:
        response = active_client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=temperature,
                response_mime_type="application/json",
                response_schema=response_schema,
            ),
        )
    except genai_errors.APIError as exc:
        status_code = getattr(exc, "code", None)
        message_upper = str(exc).upper()
        logger.warning("Gemini API error occurred (status=%s).", status_code)

        if status_code == 429 or "RESOURCE_EXHAUSTED" in message_upper or "QUOTA" in message_upper:
            raise GeminiServiceError(
                status_code=429,
                detail="Gemini API quota or rate limit exceeded. Please wait a moment and try again.",
            ) from exc

        if status_code in (401, 403) or "API_KEY" in message_upper or "PERMISSION_DENIED" in message_upper:
            raise GeminiServiceError(
                status_code=502,
                detail="Gemini API authentication failed. Please verify GEMINI_API_KEY in backend/.env.",
            ) from exc

        raise GeminiServiceError(
            status_code=502,
            detail="The AI service returned an error. Please try again shortly.",
        ) from exc
    except GeminiServiceError:
        raise
    except Exception as exc:
        logger.warning("Unexpected error communicating with Gemini service: %s", type(exc).__name__)
        raise GeminiServiceError(
            status_code=502,
            detail="Unable to reach the AI service. Please try again shortly.",
        ) from exc

    raw_text = getattr(response, "text", None)
    if not raw_text or not raw_text.strip():
        raise GeminiServiceError(
            status_code=502,
            detail="The AI service returned an empty response.",
        )

    try:
        return response_schema.model_validate_json(raw_text)
    except (ValidationError, json.JSONDecodeError, ValueError) as exc:
        logger.warning("Gemini response failed schema validation: %s", type(exc).__name__)
        raise GeminiServiceError(
            status_code=502,
            detail=invalid_message,
        ) from exc


def _build_profiling_prompt(resume_text: str) -> str:
    return (
        "You are an objective technical recruiter assistant. "
        "Extract a structured candidate profile strictly from the provided resume text.\n\n"
        "CRITICAL GROUNDING RULES:\n"
        "1. ONLY include facts, skills, projects, education, and experience explicitly stated in the resume.\n"
        "2. Do NOT invent, assume, or extrapolate qualifications, job titles, degrees, or years of experience.\n"
        "3. If a field is not stated in the resume, return null for optional scalars, [] for lists, "
        'or "Not Specified" for experience_level.\n'
        "4. For suggested_focus_areas, list up to 5 interview topics directly grounded in the resume's skills or projects.\n"
        "5. Write a concise, factual 2-3 sentence summary based strictly on the resume.\n\n"
        "<RESUME_TEXT>\n"
        f"{resume_text.strip()}\n"
        "</RESUME_TEXT>"
    )


def extract_candidate_profile(
    resume_text: str,
    *,
    client: Optional[genai.Client] = None,
) -> CandidateProfileExtraction:
    """Call Google Gemini to extract and validate a structured candidate profile."""
    cleaned_text = (resume_text or "").strip()
    if len(cleaned_text) < 20:
        raise GeminiServiceError(
            status_code=400,
            detail="Resume text is too short to extract a candidate profile.",
        )

    prompt = _build_profiling_prompt(cleaned_text)
    return _call_gemini_json(
        prompt,
        CandidateProfileExtraction,
        temperature=0.1,
        invalid_message="The AI profiling service returned an invalid profile format.",
        client=client,
    )


def _build_question_generation_prompt(
    profile: CandidateProfileExtraction,
    target_role: str,
    experience_level: str,
    mode: InterviewMode,
    difficulty: InterviewDifficulty,
    question_count: int,
    programming_language: Optional[str],
    topics: List[str],
) -> str:
    mode_instructions = (
        "Mode is LIVE AI VIDEO INTERVIEW: generate spoken-friendly questions mixing "
        "'technical', 'resume_project', and 'behavioral' (HR) types. "
        "Set mcq_choices and coding_test_cases to null."
        if mode == "live_video"
        else (
            f"Mode is CHATBOT TECHNICAL INTERVIEW (Language: {programming_language}): "
            "generate a balanced mix of 'technical', 'resume_project', 'mcq' (include 4 clear mcq_choices), "
            f"and at least one 'coding' challenge solvable in {programming_language} "
            "(include 2-3 coding_test_cases with input and expected_output)."
        )
    )

    profile_json = json.dumps(
        {
            "headline": profile.headline,
            "experience_level": profile.experience_level,
            "years_of_experience": profile.years_of_experience,
            "skills": profile.skills,
            "projects": profile.projects,
            "education": profile.education,
            "suggested_focus_areas": profile.suggested_focus_areas,
            "summary": profile.summary,
        },
        ensure_ascii=False,
    )

    return (
        "You are an expert technical interviewer creating a personalized interview plan.\n\n"
        f"Generate EXACTLY {question_count} interview questions.\n"
        f"Target Role: {target_role}\n"
        f"Experience Level: {experience_level}\n"
        f"Difficulty: {difficulty}\n"
        f"Selected Topics: {', '.join(topics) if topics else 'Grounded in candidate profile'}\n"
        f"{mode_instructions}\n\n"
        "CRITICAL GROUNDING RULES:\n"
        "1. Base resume_project and technical questions on the candidate's actual skills, projects, education, and summary.\n"
        "2. Do NOT invent candidate projects, employers, degrees, or skills absent from the profile.\n"
        "3. Match the requested difficulty level across all generated questions.\n\n"
        f"<CANDIDATE_PROFILE>\n{profile_json}\n</CANDIDATE_PROFILE>"
    )


def generate_interview_questions(
    profile: CandidateProfileExtraction,
    *,
    target_role: str,
    experience_level: str,
    mode: InterviewMode,
    difficulty: InterviewDifficulty,
    question_count: int,
    programming_language: Optional[str] = None,
    topics: Optional[List[str]] = None,
    client: Optional[genai.Client] = None,
) -> List[GeneratedQuestionItem]:
    """Generate personalized interview questions grounded in a confirmed candidate profile."""
    prompt = _build_question_generation_prompt(
        profile=profile,
        target_role=target_role,
        experience_level=experience_level,
        mode=mode,
        difficulty=difficulty,
        question_count=question_count,
        programming_language=programming_language,
        topics=topics or [],
    )
    payload = _call_gemini_json(
        prompt,
        GeneratedQuestionsPayload,
        temperature=0.3,
        invalid_message="The AI service returned an invalid interview question format.",
        client=client,
    )
    return payload.questions[:question_count]
