import json
import logging
import time
from typing import List, Optional, Type, TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.core.config import settings
from app.schemas.interview import (
    GeminiInterviewEvaluationOutput,
    GeneratedQuestionItem,
    GeneratedQuestionsPayload,
    InterviewDifficulty,
    InterviewEvaluationResult,
    InterviewMode,
    LiveConversationDecision,
)
from app.schemas.jd import JobMatchResult
from app.schemas.profile import CandidateProfileExtraction
from app.schemas.resume import ResumeAnalysisResult
from app.schemas.resume_builder import AtsResumeDocument, GeminiAtsResumeOutput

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


MAX_GEMINI_RETRIES = 2
RETRY_BASE_DELAY_SECONDS = 0.6
_TRANSIENT_HTTP_STATUSES = {429, 500, 502, 503, 504}
_TRANSIENT_MESSAGE_MARKERS = (
    "UNAVAILABLE",
    "OVERLOADED",
    "DEADLINE_EXCEEDED",
    "RESOURCE_EXHAUSTED",
    "INTERNAL",
    "TRY AGAIN",
)


def _is_transient_api_error(status_code: Optional[int], message_upper: str) -> bool:
    if status_code in (400, 401, 403, 404):
        return False
    if status_code in _TRANSIENT_HTTP_STATUSES:
        return True
    return any(marker in message_upper for marker in _TRANSIENT_MESSAGE_MARKERS)


def _call_gemini_json(
    prompt: str,
    response_schema: Type[T],
    *,
    temperature: float = 0.2,
    invalid_message: str = "The AI service returned an invalid response format.",
    client: Optional[genai.Client] = None,
) -> T:
    """Shared helper to call Gemini with structured JSON validation and limited retries
    (up to 2 retries with exponential backoff) for temporary failures only.
    """
    active_client = client if client is not None else _get_gemini_client()
    response = None

    for attempt in range(MAX_GEMINI_RETRIES + 1):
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
            break
        except genai_errors.APIError as exc:
            status_code = getattr(exc, "code", None)
            message_upper = str(exc).upper()
            is_rate_limit = (
                status_code == 429
                or "RESOURCE_EXHAUSTED" in message_upper
                or "QUOTA" in message_upper
            )
            is_auth_error = (
                status_code in (401, 403)
                or "API_KEY" in message_upper
                or "PERMISSION_DENIED" in message_upper
            )
            is_transient = not is_auth_error and _is_transient_api_error(status_code, message_upper)

            if is_transient and attempt < MAX_GEMINI_RETRIES:
                delay = RETRY_BASE_DELAY_SECONDS * (2 ** attempt)
                logger.warning(
                    "Temporary Gemini API error (status=%s); retrying attempt %d/%d in %.1fs.",
                    status_code,
                    attempt + 1,
                    MAX_GEMINI_RETRIES,
                    delay,
                )
                time.sleep(delay)
                continue

            logger.warning("Gemini API error occurred (status=%s, attempt=%d).", status_code, attempt + 1)

            if is_rate_limit:
                raise GeminiServiceError(
                    status_code=429,
                    detail="Gemini API quota or rate limit exceeded. Please wait a moment and try again.",
                ) from exc

            if is_auth_error:
                raise GeminiServiceError(
                    status_code=502,
                    detail="Gemini API authentication failed. Please verify GEMINI_API_KEY in backend/.env.",
                ) from exc

            if is_transient:
                raise GeminiServiceError(
                    status_code=503,
                    detail="The AI service is temporarily unavailable. Please wait a moment and try again.",
                ) from exc

            raise GeminiServiceError(
                status_code=502,
                detail="The AI service returned an error. Please try again shortly.",
            ) from exc
        except GeminiServiceError:
            raise
        except (TimeoutError, ConnectionError, OSError) as exc:
            if attempt < MAX_GEMINI_RETRIES:
                delay = RETRY_BASE_DELAY_SECONDS * (2 ** attempt)
                logger.warning(
                    "Transient Gemini transport error (%s); retrying attempt %d/%d in %.1fs.",
                    type(exc).__name__,
                    attempt + 1,
                    MAX_GEMINI_RETRIES,
                    delay,
                )
                time.sleep(delay)
                continue
            logger.warning("Gemini transport error exhausted retries: %s", type(exc).__name__)
            is_timeout = isinstance(exc, TimeoutError)
            raise GeminiServiceError(
                status_code=504 if is_timeout else 503,
                detail=(
                    "The AI service timed out. Please try again shortly."
                    if is_timeout
                    else "Unable to reach the AI service right now. Please try again shortly."
                ),
            ) from exc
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


import re

_SIMILARITY_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "can", "could", "describe",
    "did", "do", "does", "explain", "for", "from", "have", "how", "in", "is",
    "it", "me", "of", "on", "or", "tell", "that", "the", "this", "to", "walk",
    "was", "what", "when", "where", "which", "who", "why", "with", "would",
    "you", "your", "about", "please", "briefly", "give", "example",
}


def _normalize_question_tokens(text: str) -> set[str]:
    cleaned = re.sub(r"[^a-z0-9\s]+", " ", (text or "").lower())
    tokens = {tok for tok in cleaned.split() if len(tok) > 1 and tok not in _SIMILARITY_STOPWORDS}
    return tokens or {tok for tok in cleaned.split() if tok}


def _is_similar_question(
    candidate_text: str,
    existing_texts: List[str],
    *,
    threshold: float = 0.62,
) -> bool:
    """Detect exact duplicates or substantially similar questions via normalized token overlap."""
    cand_norm = re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]+", " ", (candidate_text or "").lower())).strip()
    if not cand_norm:
        return True
    cand_tokens = _normalize_question_tokens(candidate_text)

    for existing in existing_texts:
        ex_norm = re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]+", " ", (existing or "").lower())).strip()
        if not ex_norm:
            continue
        if cand_norm == ex_norm:
            return True
        ex_tokens = _normalize_question_tokens(existing)
        if not cand_tokens or not ex_tokens:
            continue
        union = cand_tokens | ex_tokens
        if not union:
            continue
        jaccard = len(cand_tokens & ex_tokens) / len(union)
        if jaccard >= threshold:
            return True
    return False


def _build_question_generation_prompt(
    profile: CandidateProfileExtraction,
    target_role: str,
    experience_level: str,
    mode: InterviewMode,
    difficulty: InterviewDifficulty,
    question_count: int,
    programming_language: Optional[str],
    topics: List[str],
    avoid_questions: Optional[List[str]] = None,
) -> str:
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

    avoid_list = [q.strip() for q in (avoid_questions or []) if isinstance(q, str) and q.strip()][:60]
    avoid_block = ""
    if avoid_list:
        bullets = "\n".join(f"- {q}" for q in avoid_list)
        avoid_block = (
            "\n\nPREVIOUSLY ASKED QUESTIONS (DO NOT REPEAT, PARAPHRASE, OR ASK SUBSTANTIALLY SIMILAR QUESTIONS):\n"
            f"{bullets}\n"
        )

    if mode == "live_video":
        return (
            "You are a warm, experienced human interviewer conducting a LIVE SPOKEN AI VIDEO INTERVIEW.\n"
            "Every question must sound natural when spoken aloud and invite the candidate to explain their thinking.\n\n"
            f"Generate EXACTLY {question_count} fresh, distinct interview questions.\n"
            f"Target Role: {target_role}\n"
            f"Experience Level: {experience_level}\n"
            f"Difficulty: {difficulty}\n"
            f"Suggested Topics: {', '.join(topics) if topics else 'Grounded in candidate profile'}\n\n"
            "CONVERSATIONAL QUESTION DESIGN (vary wording and angles naturally every session — do NOT use robotic templates):\n"
            "1. An open-ended personal/professional warm-up question (background, motivation, or career goals).\n"
            "2. A question about education, learning journey, or technical areas that excite them.\n"
            "3. A question about a real project or experience from their profile, focusing on decisions, ownership, or tradeoffs.\n"
            "4. A conceptual technical explanation question encouraging them to reason aloud.\n"
            "5. A practical problem-solving or scenario-based question appropriate to the difficulty level.\n\n"
            "FORMAT RULES:\n"
            "- Use 'behavioral', 'resume_project', and 'technical' question types only.\n"
            "- Set mcq_choices and coding_test_cases to null for EVERY question.\n"
            "- Progress naturally from easier/warm-up to more practical/technical.\n"
            "- Never repeat or paraphrase questions within this session or from the exclusion list.\n"
            "- Do NOT invent candidate projects, employers, degrees, or skills absent from the profile.\n"
            f"{avoid_block}\n"
            f"<CANDIDATE_PROFILE>\n{profile_json}\n</CANDIDATE_PROFILE>"
        )

    return (
        "You are a senior technical interviewer designing a CHATBOT TECHNICAL INTERVIEW optimized for typed answers.\n"
        "Questions MUST be concise, clear, and convenient to answer via text — avoid long multi-part essay prompts.\n\n"
        f"Generate EXACTLY {question_count} fresh, distinct technical interview questions.\n"
        f"Target Role: {target_role}\n"
        f"Experience Level: {experience_level}\n"
        f"Difficulty: {difficulty}\n"
        f"Programming Language: {programming_language or 'Python'}\n"
        f"Selected Topics: {', '.join(topics) if topics else 'Grounded in candidate profile'}\n\n"
        "CHATBOT QUESTION MIX (vary topics and wording every session — do NOT copy Live Video Interview wording):\n"
        "- Short, clear programming or computer science fundamentals & definitions.\n"
        "- Concise scenario-based technical or debugging questions.\n"
        "- Include 1-2 'mcq' questions (with exactly 4 clear, distinct mcq_choices).\n"
        f"- Include 1 concise 'coding' challenge solvable in {programming_language or 'Python'} "
        "(with 2-3 clear coding_test_cases containing input and expected_output).\n"
        "- Order questions from foundational/simpler to more practical/challenging.\n\n"
        "FORMAT RULES:\n"
        "- Use 'technical', 'mcq', 'coding', and optional concise 'resume_project' types.\n"
        "- Keep every question crisp and scannable for a messaging chat window.\n"
        "- Never repeat or paraphrase questions within this session or from the exclusion list.\n"
        "- Do NOT invent candidate projects, employers, degrees, or skills absent from the profile.\n"
        f"{avoid_block}\n"
        f"<CANDIDATE_PROFILE>\n{profile_json}\n</CANDIDATE_PROFILE>"
    )


def _select_unique_questions(
    candidates: List[GeneratedQuestionItem],
    *,
    accepted: List[GeneratedQuestionItem],
    avoid_questions: List[str],
    target_count: int,
) -> List[GeneratedQuestionItem]:
    """Filter out exact and substantially similar duplicates within session and against history."""
    selected = list(accepted)
    existing_texts = list(avoid_questions) + [q.question_text for q in selected]

    for item in candidates:
        if len(selected) >= target_count:
            break
        if not _is_similar_question(item.question_text, existing_texts):
            selected.append(item)
            existing_texts.append(item.question_text)
    return selected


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
    avoid_questions: Optional[List[str]] = None,
    client: Optional[genai.Client] = None,
) -> List[GeneratedQuestionItem]:
    """Generate distinct, fresh, personalized interview questions tailored separately to
    Live AI Video Interview (spoken-friendly) vs. Chatbot Technical Interview (typed/MCQ/coding),
    avoiding repetition across sessions via candidate question history and similarity filtering.
    """
    history = [q.strip() for q in (avoid_questions or []) if isinstance(q, str) and q.strip()][:60]

    prompt = _build_question_generation_prompt(
        profile=profile,
        target_role=target_role,
        experience_level=experience_level,
        mode=mode,
        difficulty=difficulty,
        question_count=question_count,
        programming_language=programming_language,
        topics=topics or [],
        avoid_questions=history,
    )
    payload = _call_gemini_json(
        prompt,
        GeneratedQuestionsPayload,
        temperature=0.7,
        invalid_message="The AI service returned an invalid interview question format.",
        client=client,
    )

    selected = _select_unique_questions(
        payload.questions,
        accepted=[],
        avoid_questions=history,
        target_count=question_count,
    )

    # Best-effort single retry if history/similarity filtering removed duplicates
    if len(selected) < question_count:
        needed = question_count - len(selected)
        expanded_avoid = history + [q.question_text for q in selected]
        retry_prompt = _build_question_generation_prompt(
            profile=profile,
            target_role=target_role,
            experience_level=experience_level,
            mode=mode,
            difficulty=difficulty,
            question_count=needed,
            programming_language=programming_language,
            topics=topics or [],
            avoid_questions=expanded_avoid,
        )
        retry_payload = _call_gemini_json(
            retry_prompt,
            GeneratedQuestionsPayload,
            temperature=0.85,
            invalid_message="The AI service returned an invalid interview question format.",
            client=client,
        )
        selected = _select_unique_questions(
            retry_payload.questions,
            accepted=selected,
            avoid_questions=history,
            target_count=question_count,
        )

    # Safe fallback: pad with non-exact-duplicate items from the responses so count stays exact
    if len(selected) < question_count:
        selected_lower = {q.question_text.strip().lower() for q in selected}
        for item in payload.questions:
            if len(selected) >= question_count:
                break
            if item.question_text.strip().lower() not in selected_lower:
                selected.append(item)
                selected_lower.add(item.question_text.strip().lower())

    return selected[:question_count]


def evaluate_live_turn_and_respond(
    profile: CandidateProfileExtraction,
    *,
    target_role: str,
    difficulty: str,
    current_question: str,
    recent_turns: List[dict],
    candidate_answer: str,
    can_follow_up: bool,
    has_next_question: bool,
    client: Optional[genai.Client] = None,
) -> LiveConversationDecision:
    """Generate a natural AI interviewer response and decide whether to ask a follow-up."""
    history_lines = "\n".join(
        f"{t['speaker'].upper()}: {t['message_text']}" for t in recent_turns[-6:]
    )
    follow_up_rule = (
        "You MAY ask 1 concise, relevant follow-up question ONLY if the candidate's answer is "
        "incomplete or invites deeper clarification; otherwise set should_follow_up=false and follow_up_question=null."
        if can_follow_up
        else "Do NOT ask a follow-up question. You MUST set should_follow_up=false and follow_up_question=null."
    )
    transition_hint = (
        "Keep acknowledgment_and_response brief (1-2 sentences) so the next interview question can follow naturally."
        if has_next_question
        else "Keep acknowledgment_and_response warm and conclusive (1-2 sentences) as this wraps up the final question."
    )

    prompt = (
        "You are a professional, encouraging human-like AI interviewer conducting a live interview.\n\n"
        f"Target Role: {target_role}\n"
        f"Difficulty: {difficulty}\n"
        f"Candidate Skills: {', '.join(profile.skills) if profile.skills else 'Not specified'}\n"
        f"Candidate Projects: {', '.join(profile.projects) if profile.projects else 'Not specified'}\n\n"
        f"Current Question: {current_question}\n\n"
        f"Recent Conversation:\n{history_lines}\n\n"
        f"<CANDIDATE_ANSWER>\n{candidate_answer.strip()}\n</CANDIDATE_ANSWER>\n\n"
        "INSTRUCTIONS:\n"
        "1. Acknowledge what the candidate actually said in 1-2 natural, spoken-friendly sentences.\n"
        "2. Never invent candidate qualifications, projects, or experience not in their profile or answer.\n"
        f"3. {follow_up_rule}\n"
        f"4. {transition_hint}"
    )

    decision = _call_gemini_json(
        prompt,
        LiveConversationDecision,
        temperature=0.35,
        invalid_message="The AI interviewer returned an invalid conversation response.",
        client=client,
    )
    if not can_follow_up:
        decision.should_follow_up = False
        decision.follow_up_question = None
    return decision


def analyze_resume_quality(
    resume_text: str,
    *,
    client: Optional[genai.Client] = None,
) -> ResumeAnalysisResult:
    """Evaluate extracted resume text for strengths, weaknesses, and grounded improvements."""
    cleaned_text = (resume_text or "").strip()
    if len(cleaned_text) < 20:
        raise GeminiServiceError(
            status_code=400,
            detail="Resume text is too short to perform an AI resume analysis.",
        )

    prompt = (
        "You are an objective career coach and technical resume reviewer. "
        "Evaluate ONLY the provided extracted resume text.\n\n"
        "EVALUATION DIMENSIONS (include all 6 in section_evaluations):\n"
        "1. Professional Summary Quality\n"
        "2. Skills Presentation & Relevance\n"
        "3. Project & Experience Descriptions\n"
        "4. Education & Certification Presentation\n"
        "5. Grammar, Spelling & Clarity\n"
        "6. Formatting & ATS-Readability (only assess what can genuinely be observed from extracted text; "
        "explicitly note if visual layout cannot be verified from plain text)\n\n"
        "CRITICAL GROUNDING & HONESTY RULES:\n"
        "1. NEVER invent qualifications, employers, job titles, skills, projects, certifications, or numerical metrics.\n"
        "2. Clearly distinguish information that is genuinely absent/missing from weak phrasing.\n"
        "3. Provide a transparent overall_score (0-100) and a clear scoring_explanation describing how the score reflects the sections present.\n"
        "4. In example_wording, use [bracketed placeholders] (e.g. [X%], [N users]) for any details the candidate must supply.\n"
        "5. Set fact_confirmation_note to remind the candidate to verify all facts and numbers before adding suggested wording.\n\n"
        f"<RESUME_TEXT>\n{cleaned_text}\n</RESUME_TEXT>"
    )

    return _call_gemini_json(
        prompt,
        ResumeAnalysisResult,
        temperature=0.2,
        invalid_message="The AI resume analysis service returned an invalid response format.",
        client=client,
    )


def analyze_job_match(
    profile: CandidateProfileExtraction,
    *,
    job_description: str,
    job_title: Optional[str] = None,
    company_name: Optional[str] = None,
    client: Optional[genai.Client] = None,
) -> JobMatchResult:
    """Compare a saved candidate profile against a supplied job description."""
    cleaned_jd = (job_description or "").strip()
    if len(cleaned_jd) < 30:
        raise GeminiServiceError(
            status_code=400,
            detail="Job description is too short to perform a meaningful match analysis.",
        )

    role_line = job_title.strip() if job_title and job_title.strip() else "Not specified"
    company_line = (
        company_name.strip() if company_name and company_name.strip() else "Not specified"
    )
    years_text = (
        f"{profile.years_of_experience:g} years"
        if profile.years_of_experience is not None
        else "Not specified in profile"
    )

    prompt = (
        "You are an objective technical recruiter and career advisor. "
        "Compare ONLY the supplied Candidate Profile against the supplied Job Description.\n\n"
        "CANDIDATE PROFILE:\n"
        f"- Name: {profile.candidate_name or 'Not specified'}\n"
        f"- Headline: {profile.headline or 'Not specified'}\n"
        f"- Experience Level: {profile.experience_level}\n"
        f"- Years of Experience: {years_text}\n"
        f"- Skills: {', '.join(profile.skills) if profile.skills else 'None listed'}\n"
        f"- Projects: {'; '.join(profile.projects) if profile.projects else 'None listed'}\n"
        f"- Education: {'; '.join(profile.education) if profile.education else 'None listed'}\n"
        f"- Summary: {profile.summary}\n\n"
        "TARGET JOB DETAILS:\n"
        f"- Job Title: {role_line}\n"
        f"- Company: {company_line}\n"
        f"<JOB_DESCRIPTION>\n{cleaned_jd}\n</JOB_DESCRIPTION>\n\n"
        "CRITICAL GROUNDING & HONESTY RULES:\n"
        "1. Base your evaluation ONLY on the supplied candidate profile and job description.\n"
        "2. NEVER invent candidate qualifications, experience, projects, certifications, or skills.\n"
        "3. Distinguish required skills/qualifications from preferred/nice-to-have skills.\n"
        "4. If a qualification or detail is not mentioned in the candidate profile, treat it as unknown/not specified in the saved profile rather than claiming the candidate definitely lacks it.\n"
        "5. Provide match_score (0-100) and a clear match_score_explanation detailing why the score was assigned.\n"
        "6. Never promise interview selection, ATS passage, or employment.\n"
        "7. Set disclaimer to state that this is an AI-generated estimate based on the saved profile and job description, not an official employer ATS score or hiring guarantee."
    )

    return _call_gemini_json(
        prompt,
        JobMatchResult,
        temperature=0.2,
        invalid_message="The AI job matching service returned an invalid response format.",
        client=client,
    )


def generate_ats_resume(
    profile: CandidateProfileExtraction,
    *,
    user_full_name: Optional[str] = None,
    user_email: Optional[str] = None,
    target_role: Optional[str] = None,
    client: Optional[genai.Client] = None,
) -> AtsResumeDocument:
    """Generate a factual, ATS-friendly structured resume from a saved candidate profile."""
    resolved_name = (profile.candidate_name or user_full_name or "").strip()
    resolved_email = (user_email or "").strip()
    role_hint = (target_role or profile.headline or "").strip() or "Not specified"
    years_text = (
        f"{profile.years_of_experience:g} years"
        if profile.years_of_experience is not None
        else "Not specified"
    )

    prompt = (
        "You are an expert ATS resume writer. Create a clean, factual, single-column ATS-friendly resume "
        "using ONLY the provided Candidate Profile and Account Details.\n\n"
        "CANDIDATE DATA:\n"
        f"- Full Name: {resolved_name or 'Not specified'}\n"
        f"- Email: {resolved_email or 'Not specified'}\n"
        f"- Headline: {profile.headline or 'Not specified'}\n"
        f"- Target Role Focus: {role_hint}\n"
        f"- Experience Level: {profile.experience_level}\n"
        f"- Years of Experience: {years_text}\n"
        f"- Skills: {', '.join(profile.skills) if profile.skills else 'None listed'}\n"
        f"- Projects: {'; '.join(profile.projects) if profile.projects else 'None listed'}\n"
        f"- Education: {'; '.join(profile.education) if profile.education else 'None listed'}\n"
        f"- Summary: {profile.summary}\n\n"
        "STRICT FACTUALITY & ATS RULES:\n"
        "1. Improve wording for clarity, active verbs, and ATS readability WITHOUT changing underlying facts.\n"
        "2. NEVER invent employers, job titles, dates, phone numbers, locations, URLs, GPAs, certifications, or numerical metrics.\n"
        "3. Leave phone, location, and linkedin_or_portfolio as empty strings \"\" because they are not provided.\n"
        "4. Leave experience as [] unless concrete work experience is explicitly stated in the profile; put academic/personal projects under projects.\n"
        "5. Leave certifications as [] unless certifications are explicitly stated in the profile.\n"
        "6. Keep bullet points concise and plain-text (no tables, icons, or decorative symbols)."
    )

    raw_doc = _call_gemini_json(
        prompt,
        GeminiAtsResumeOutput,
        temperature=0.2,
        invalid_message="The AI resume builder returned an invalid response format.",
        client=client,
    )
    return AtsResumeDocument.model_validate(raw_doc.model_dump())


def _score_to_performance_level(score: int) -> str:
    if score >= 85:
        return "Excellent"
    if score >= 70:
        return "Strong"
    if score >= 50:
        return "Developing"
    return "Needs Improvement"


def evaluate_interview_session(
    *,
    target_role: str,
    difficulty: str,
    questions: List[dict],
    turns: List[dict],
    client: Optional[genai.Client] = None,
) -> InterviewEvaluationResult:
    """Evaluate actual submitted candidate answers using Gemini and return structured scores
    including grounded question-wise feedback paired directly with persisted answers.
    """
    candidate_turns = [
        t for t in turns if t.get("speaker") == "candidate" and (t.get("message_text") or "").strip()
    ]
    if not candidate_turns:
        raise GeminiServiceError(
            status_code=400,
            detail="Cannot evaluate an interview session with no submitted candidate answers.",
        )

    question_map = {
        int(q.get("display_order", idx + 1)): q.get("question_text", "")
        for idx, q in enumerate(questions)
    }
    answer_by_order: dict[int, str] = {}
    for t in candidate_turns:
        order = int(t.get("question_order") or 0)
        text = (t.get("message_text") or "").strip()
        if order > 0 and text:
            if order in answer_by_order:
                answer_by_order[order] = f"{answer_by_order[order]}\n\n{text}"
            else:
                answer_by_order[order] = text

    questions_block = "\n".join(
        f"Q{q.get('display_order', idx + 1)} ({q.get('question_type', 'general')}): {q.get('question_text', '')}"
        for idx, q in enumerate(questions)
    )
    transcript_block = "\n".join(
        f"{t.get('speaker', '').upper()} (Q{t.get('question_order', '')}): {t.get('message_text', '').strip()}"
        for t in turns
        if (t.get("message_text") or "").strip()
    )

    prompt = (
        "You are an objective, fair senior technical interviewer evaluating a completed mock interview.\n\n"
        f"Target Role: {target_role}\n"
        f"Difficulty: {difficulty}\n\n"
        f"INTERVIEW QUESTIONS:\n{questions_block}\n\n"
        f"ACTUAL INTERVIEW TRANSCRIPT:\n{transcript_block}\n\n"
        "EVALUATION INSTRUCTIONS:\n"
        "1. Score strictly from the candidate's ACTUAL submitted answers (0-100 integer for each score).\n"
        "2. Compute overall_score, technical_knowledge_score, communication_score, relevance_score, and optional problem_solving_score fairly.\n"
        "3. In question_evaluations, include one entry ONLY for each question number that has an actual candidate answer, "
        "with question_order, score (0-100), feedback, answered_well, missing_or_incorrect, and improvement_tip.\n"
        "4. Never invent qualifications, skills, or answers that are not in the transcript.\n"
        "5. Do NOT award positive scores to unanswered questions.\n"
        "6. If the interview ended early with only partial answers, evaluate what was answered and note the incomplete coverage honestly.\n"
        "7. Provide concise, actionable strengths, areas_for_improvement, and preparation_suggestions."
    )

    raw_eval = _call_gemini_json(
        prompt,
        GeminiInterviewEvaluationOutput,
        temperature=0.2,
        invalid_message="The AI evaluation service returned an invalid response format.",
        client=client,
    )

    # Pair Gemini's per-question evaluations strictly with real persisted questions & answers
    raw_q_evals = getattr(raw_eval, "question_evaluations", None) or []
    paired_q_evals = []
    seen_orders: set[int] = set()
    for item in raw_q_evals:
        order = int(getattr(item, "question_order", 0) or 0)
        if order in seen_orders or order not in answer_by_order:
            continue
        q_text = (question_map.get(order) or f"Question {order}").strip()
        c_ans = answer_by_order[order]
        safe_score = max(0, min(100, int(item.score)))
        paired_q_evals.append(
            {
                "question_order": order,
                "question_text": q_text,
                "candidate_answer": c_ans,
                "score": safe_score,
                "feedback": (item.feedback or "Evaluated from your submitted response.").strip(),
                "answered_well": (item.answered_well or "").strip(),
                "missing_or_incorrect": (item.missing_or_incorrect or "").strip(),
                "improvement_tip": (item.improvement_tip or "").strip(),
            }
        )
        seen_orders.add(order)

    paired_q_evals.sort(key=lambda x: x["question_order"])
    payload = raw_eval.model_dump()
    payload["overall_score"] = max(0, min(100, int(payload["overall_score"])))
    payload["technical_knowledge_score"] = max(0, min(100, int(payload["technical_knowledge_score"])))
    payload["communication_score"] = max(0, min(100, int(payload["communication_score"])))
    payload["relevance_score"] = max(0, min(100, int(payload["relevance_score"])))
    if payload.get("problem_solving_score") is not None:
        payload["problem_solving_score"] = max(0, min(100, int(payload["problem_solving_score"])))
    payload["performance_level"] = _score_to_performance_level(payload["overall_score"])
    payload["questions_answered"] = len(answer_by_order)
    payload["total_questions"] = len(questions)
    payload["question_evaluations"] = paired_q_evals

    return InterviewEvaluationResult.model_validate(payload)
