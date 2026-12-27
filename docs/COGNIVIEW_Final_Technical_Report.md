# COGNIVIEW — Final Technical Report

**RK Innovex Generative AI Internship — Task 3**  
**Project Title:** Cogniview — An AI-Powered Intelligent Interview Platform  
**Repository:** https://github.com/kamalikasenthilnaathan09/Cogniview  

---

## 1. Project Introduction & Objectives

Cogniview is a full-stack Generative AI interview preparation platform that helps candidates move from resume preparation to personalized interview practice and grounded performance feedback in one unified web application.

### Objectives
1. **Resume Understanding:** Parse uploaded PDF and DOCX resumes safely and extract factual, editable candidate profiles using Google Gemini without inventing qualifications.
2. **Career Readiness Tools:** Provide AI resume quality analysis, job description matching, and an ATS-friendly resume builder with 9 built-in templates and PDF/DOCX exports.
3. **Dual Interview Modes:** Offer two distinct interview experiences accessed through the unified **Mock Interview** setup flow (`/interview`):
   - **Live AI Video Interview:** Dark Google Meet-inspired spoken interview room with real webcam/microphone controls and browser speech synthesis/recognition.
   - **Chatbot Technical Interview:** Camera-free, messaging-style technical chat supporting open-ended questions, MCQs, and coding challenges.
4. **Fresh, Grounded Questions:** Generate exactly **5** fresh, non-repetitive questions tailored separately to spoken vs. typed modes, avoiding previously asked questions per user.
5. **Actionable Evaluation:** Deliver structured, persisted AI evaluation reports with overall scores, deterministic performance levels, sub-scores, and **question-by-question breakdowns** strictly paired with actual submitted answers.

---

## 2. Problem Statement

Conventional interview preparation often relies on generic, static question banks that ignore a candidate's real projects, education, skills, and target role. Candidates also struggle to track progress across sessions or receive specific feedback tied to what they actually answered. Cogniview addresses these challenges by integrating structured resume parsing, grounded Gemini generation, dual interview rooms, retry-safe API orchestration, and persistent per-user analytics inside one secure application.

---

## 3. Functional & Non-Functional Requirements

### Functional Requirements
- User registration, login, logout, session persistence, profile editing, password change, and forgot/reset password workflows.
- Mandatory PDF/DOCX resume validation (10 MB max, extension + file-signature checks) and text extraction.
- Structured AI candidate profile extraction and editing (`PATCH /api/profiles/{id}`).
- AI Resume Quality Analysis, Job Description Matching, and ATS Resume Builder (9 templates, live preview, PDF/DOCX export).
- Unified **Mock Interview** setup (`/interview`) launching either **Live AI Video Interview** or **Chatbot Technical Interview**.
- Progressive question hiding: generated questions are hidden on the Session Summary screen and revealed one at a time only after clicking **Start Interview**.
- Distinct 5-question generation per mode with zero extra adaptive follow-ups and cross-session repetition avoidance isolated per user.
- Editable speech transcript capture in Live mode with graceful stop-and-flush behavior so no final spoken words are dropped.
- Grounded overall and question-wise evaluation reports saved to SQLite and reflected on the Dashboard and Interview History views.

### Non-Functional Requirements
- **Security & Data Isolation:** Argon2id password hashing, JWT authentication with `token_version` invalidation, and strict `user_id` ownership verification across all user-owned resources.
- **Reliability:** Bounded retries (maximum 2 retries, exponential backoff `0.6s` and `1.2s`) for transient Gemini failures (`429`, `500`, `502`, `503`, `504`, `TimeoutError`, `ConnectionError`, `OSError`). Permanent errors (`400`, `401`, `403`, `404`, malformed JSON) fail fast without unnecessary retries.
- **Privacy:** Camera and microphone media streams remain strictly inside the candidate's browser; only text transcripts are sent to and persisted by the backend.
- **Responsiveness:** Clean, usable layouts across desktop, tablet, and mobile viewports using Tailwind CSS 4.
- **Honesty & Transparency:** No mock dashboard metrics, no fabricated scores for unanswered questions, and no fake automated code execution results.

---

## 4. Technologies & Libraries Used

### Frontend (`frontend/package.json`)
| Library / Tool | Version | Purpose |
|---|---|---|
| React / React DOM | `^19.3.1` | Component-based UI and state management |
| Vite | `^8.4.3` | Dev server and production bundler |
| Tailwind CSS / `@tailwindcss/vite` | `^4.3.5` | Utility-first styling and responsive layouts |
| `oxlint` | `^1.97.0` | Fast static linting |
| Web Speech API (`SpeechSynthesis` & `SpeechRecognition`) | Browser built-in | AI interviewer voice playback and live candidate speech transcription |
| MediaDevices API (`getUserMedia`) | Browser built-in | Local webcam and microphone access in Live AI Video Interview |

### Backend (`backend/requirements.txt`)
| Library / Tool | Version | Purpose |
|---|---|---|
| Python | `3.13.1` | Backend runtime |
| FastAPI | `0.168.1` | REST API framework and OpenAPI docs |
| Uvicorn | `0.58.0` | ASGI server |
| Pydantic | `2.14.4` | Request/response and Gemini JSON schema validation |
| SQLAlchemy | `2.1.10` | ORM and database abstraction |
| SQLite | Built-in | Persistent relational storage (`cogniview.db`) |
| `google-genai` | `3.12.0` | Official Google Gemini SDK |
| `python-multipart` | `0.0.37` | Multipart resume file uploads |
| `pypdf` | `7.4.1` | PDF text extraction |
| `python-docx` | `1.2.0` | DOCX parsing and export |
| `PyJWT` | `2.15.1` | JWT creation and verification |
| `pwdlib` + `argon2-cffi` | `0.4.2` / `25.1.0` | Argon2id password hashing |
| `email-validator` | `2.4.0` | Email address validation |
| `python-dotenv` | `1.2.4` | Environment variable loading |
| `httpx` / `pytest` | `0.29.0` / `9.2.0` | API testing and automated backend test suite |

---

## 5. System Architecture

### 5.1 Overall System Architecture

```mermaid
flowchart LR
    subgraph Client["React 19 + Vite Frontend (127.0.0.1:5173)"]
        Pages["Landing, Dashboard, Resume Studio, JD Match, ATS Builder, Account"]
        InterviewUI["Mock Interview Setup -> Live Video Room / Chatbot Room"]
        AuthCtx["AuthContext (JWT)"]
        BrowserAPIs["Browser MediaDevices + Web Speech API + transcriptAccumulator.js"]
    end

    subgraph Backend["FastAPI Backend (127.0.0.1:8001)"]
        Routers["Routers: auth, resume, profile, jd, resume_builder, interviews"]
        Parser["resume_parser.py (pypdf / python-docx)"]
        Exporter["resume_exporter.py (PDF / DOCX)"]
        GeminiSvc["gemini_service.py (google-genai + retry/backoff)"]
    end

    subgraph External["Database & AI Service"]
        SQLite[("SQLite (SQLAlchemy ORM)")]
        Gemini["Google Gemini API"]
    end

    Pages --> AuthCtx
    InterviewUI --> AuthCtx
    InterviewUI --> BrowserAPIs
    Pages -->|HTTP / JSON / Multipart| Routers
    InterviewUI -->|HTTP / JSON| Routers
    Routers --> Parser
    Routers --> Exporter
    Routers --> GeminiSvc
    Routers --> SQLite
    GeminiSvc --> Gemini
```

### 5.2 Frontend / Backend / API / Database Interaction

```mermaid
sequenceDiagram
    actor User
    participant FE as React Frontend
    participant API as FastAPI Router
    participant DB as SQLite (SQLAlchemy)
    participant AI as Gemini Service

    User->>FE: Submit interview configuration (/interview)
    FE->>API: POST /api/interviews (Bearer JWT)
    API->>DB: Verify profile ownership & load recent user questions
    DB-->>API: Candidate profile + up to 60 recent questions
    API->>AI: generate_interview_questions(mode, avoid_questions)
    AI-->>API: 5 validated distinct questions (with retry/backoff on 429/5xx)
    API->>DB: Persist InterviewSession + 5 InterviewQuestion rows
    DB-->>API: Saved session record
    API-->>FE: 201 Created (Session Summary; UI hides questions)
```

---

## 6. Database Architecture

Cogniview uses SQLite via SQLAlchemy ORM (`backend/app/db/models.py`):

| Table | Purpose | Key Fields & Relationships |
|---|---|---|
| `users` | Authenticated accounts | `id`, `full_name`, `email` (unique), `hashed_password`, `token_version`, `headline`, `target_role`, timestamps |
| `candidate_profiles` | Extracted & edited resume profiles | `id`, `user_id` (FK → `users`), `candidate_name`, `headline`, `experience_level`, `years_of_experience`, `skills_json`, `projects_json`, `education_json`, `focus_areas_json`, `summary` |
| `interview_sessions` | Configured interview sessions | `id`, `user_id` (FK → `users`), `candidate_profile_id` (FK → `candidate_profiles`), `target_role`, `mode` (`live_video`/`chatbot_technical`), `difficulty`, `duration_minutes`, `question_count`, `programming_language`, `status`, `overall_score`, `evaluation_json` |
| `interview_questions` | Persisted questions per session | `id`, `session_id` (FK → `interview_sessions`), `question_text`, `question_type`, `difficulty`, `topic`, `display_order`, `mcq_choices_json`, `coding_test_cases_json` |
| `interview_turns` | Full conversation transcript | `id`, `session_id` (FK), `question_id` (FK), `speaker` (`ai`/`candidate`), `message_text`, `turn_type` (`greeting`/`question`/`follow_up`/`answer`/`closing`), `question_order` |
| `integrity_events` | Transparent advisory events | `id`, `session_id` (FK), `event_type`, `details`, `occurred_at` |

---

## 7. Resume Upload, Parsing & Profile Extraction

```mermaid
flowchart LR
    Upload["Select PDF / DOCX (<= 10 MB)"] --> Validate["Check Extension & File Signature"]
    Validate --> Parse["Extract Text (pypdf / python-docx)"]
    Parse --> Reject{"Usable text?"}
    Reject -->|No| Err["Return Clear HTTP 400 Error"]
    Reject -->|Yes| Extract["POST /api/profiles/extract (Gemini Structured Output)"]
    Extract --> Review["CandidateProfileReview (Edit & Save via PATCH)"]
    Review --> Reuse["Reused by Interviews, JD Match & ATS Builder"]
```

- PDF extraction uses `pypdf` across all pages (encrypted/unreadable/image-only PDFs return clear errors without claiming OCR support).
- DOCX extraction uses `python-docx` for both paragraphs and tables.
- Uploaded files are processed in memory and not stored permanently on disk.
- Extracted profiles are strictly validated with Pydantic schemas and never invent qualifications absent from the resume.

---

## 8. Interview Setup & Interview Modes

> **Architectural Clarification:** **Mock Interview (`/interview`)** is the unified entry point and session configuration flow—**not** a separate third interview engine. It reuses the authenticated user's saved candidate profile and launches either **Mode A (Live AI Video Interview)** or **Mode B (Chatbot Technical Interview)**.

- **Mode A — Live AI Video Interview:** Natural spoken-friendly open-ended questions (warm-up, education/learning journey, project decisions/tradeoffs, conceptual reasoning, practical problem-solving). No MCQs or coding challenges.
- **Mode B — Chatbot Technical Interview:** Camera-free, concise text-friendly technical questions (CS/programming fundamentals, definitions, scenarios, 1–2 MCQs with 4 choices, and 1 concise coding challenge with test cases in the selected language).
- **Strict 5-Question Limit:** Every new session generates exactly **5** numbered questions (`Q1 of 5` → `Q5 of 5`). The greeting turn is never counted as a question, and `MAX_FOLLOW_UPS_PER_QUESTION = 0` prevents extra adaptive follow-ups.
- **Cross-Session Repetition Avoidance:** `_get_candidate_recent_question_history()` retrieves up to 60 recent questions strictly isolated to the authenticated candidate (`user_id`), passes them as an exclusion list to Gemini, applies normalized Jaccard token-overlap similarity filtering (`threshold=0.62`), and performs up to 1 targeted retry if duplicates are removed.
- **Pre-Interview Question Privacy:** The Session Summary screen hides all generated questions, MCQ choices, and coding prompts until the candidate starts the interview.

---

## 9. Live AI Video Interview Workflow

Implemented in `frontend/src/components/interview/LiveInterviewRoom.jsx` and `AIInterviewerAvatar.jsx` (`variant="meeting"`):

- **Google Meet-inspired Dark Stage:** Primary large portrait tile (`Elena Vance` or `Marcus Vance`), subtle glowing ring for speaking (violet) vs. listening (emerald), floating upper-right `"You"` candidate self-view tile with mirrored webcam preview (or clean `Camera off` placeholder), compact current-question bar below the stage, collapsible right transcript/answer drawer, and centered bottom meeting control bar.
- **Single-Owner Media Lifecycle:** `LiveInterviewRoom.jsx` directly owns `getUserMedia` video/audio streams. Bottom controls perform real hardware **Microphone Mute/Unmute** (`track.enabled`) and **Camera On/Off** (stops tracks). All tracks are cleaned up on `End Interview`, completion, `Summary`, and unmount.
- **Reliable Speech Lifecycle:** Uses `window.speechSynthesis.resume()`, short cancel delay, active utterance reference, and a live `speaking`/`pending` state monitor to transition cleanly from `interviewer_speaking` to `answer_ready` (preventing Microsoft Edge stalls).
- **Complete Transcription Pipeline:** Uses `transcriptAccumulator.js` to track finalized indices and prevent duplicates, removes premature silence auto-submission, implements `stopListeningAndFlush()` so buffered final words are captured before submission, and lets candidates review/edit the authoritative answer before clicking **Submit Answer**.

---

## 10. Chatbot Technical Interview Workflow

Implemented in `frontend/src/components/interview/ChatbotInterviewRoom.jsx`:

- **Camera-Free Messaging UI:** Full-width (`max-w-5xl` centered) WhatsApp-inspired Cogniview purple/lavender interface with zero `<video>` elements or camera/microphone permission requests.
- **Header & Status:** AI interviewer avatar with green online dot, `Cogniview AI Interviewer`, dynamic subtitle (`Online • Ready to begin` / `Online • Interview in progress` / `Typing...`), progress pill (`Q1 of 5`), language pill, `Summary`, and `End Interview`.
- **Interactive Thread:** Date divider, left-aligned AI bubbles with timestamps, right-aligned candidate gradient bubbles, three-dot animated typing indicator strictly while waiting on backend requests, and auto-scroll.
- **Question Types:** MCQ options render below the active question and lock into the candidate's message bubble upon submission. Coding challenges use a monospace input area with an explicit notice that automated code execution is disabled and solutions are reviewed by AI.
- **Resilience:** `Enter` sends (`Shift+Enter` for newline; `Ctrl/Cmd+Enter` for coding). Text is cleared only after successful backend submission and preserved on API errors. In-progress sessions restore existing turns after refresh via idempotent `POST /api/interviews/{id}/live/start`.

---

## 11. AI Evaluation & Performance Reporting

```mermaid
flowchart LR
    End["Q5 Submitted or End Interview"] --> Check{"Any non-empty candidate answer?"}
    Check -->|No| Empty["HTTP 400 / Honest Empty-State Notice (No Score)"]
    Check -->|Yes| Call["POST /api/interviews/{id}/evaluate"]
    Call --> Gemini["Gemini Structured Evaluation (retry/backoff)"]
    Gemini --> Pair["Pair question_evaluations Strictly with Real Saved Q&A"]
    Pair --> Compute["Compute performance_level, questions_answered, total_questions"]
    Compute --> Save["Persist overall_score & evaluation_json in SQLite"]
    Save --> Report["Render InterviewEvaluationPanel + Update Dashboard"]
```

- **Backend (`evaluate_interview_session()`):** Produces `overall_score`, `technical_knowledge_score`, `communication_score`, `relevance_score`, optional `problem_solving_score`, deterministic `performance_level` (`Excellent` / `Strong` / `Developing` / `Needs Improvement`), `questions_answered`, `total_questions`, `summary`, `strengths`, `areas_for_improvement`, `preparation_suggestions`, and per-question `question_evaluations` (`question_order`, `question_text`, `candidate_answer`, `score`, `feedback`, `answered_well`, `missing_or_incorrect`, `improvement_tip`).
- **Honesty Safeguards:** Unanswered questions returned by the model are filtered out; sessions with zero answers return HTTP `400`; failed AI evaluations leave `overall_score` and `evaluation_json` as `None` (no fabricated score).
- **Backward Compatibility:** Optional defaults allow previously persisted evaluation records to load cleanly with zero database migrations.

---

## 12. Authentication & Security

- **Password Hashing:** Argon2id via `pwdlib` and `argon2-cffi`.
- **JWT Sessions:** Signed HS256 JWT tokens with expiration and `token_version` revocation (incremented on password change/reset).
- **Protected Routes & Ownership:** All private API routes enforce `get_current_user` / `_assert_session_access`, returning HTTP `403` when accessing another user's profile, session, question history, transcript, or evaluation.
- **Secrets Management:** `GEMINI_API_KEY` and `JWT_SECRET_KEY` are loaded exclusively from `backend/.env` (never committed or exposed in responses/logs).
- **Upload Security:** File extension allowlist, 10 MB size cap, and binary file-signature checks before parsing.

---

## 13. Dashboard & Analytics

- Connected to authenticated user records via `GET /api/interviews` and `GET /api/profiles/latest`.
- Displays real `Total Sessions`, `Completed Interviews`, `In-Progress & Configured`, and `Average Interview Score` (`Pending evaluation` when no scored sessions exist).
- Includes `Interview Activity Over Time` (`Last 7 Days` / `Monthly`), `Session Status & Mode Breakdown`, `Performance Overview`, `Recent Activity`, and a real-data `NotificationsDropdown` (per-user read state stored in `localStorage`).
- Zero fabricated statistics, readiness scores, or placeholder trend lines.

---

## 14. Engineering Challenges & Solutions

| Challenge | Solution Implemented |
|---|---|
| Duplicate readiness panels in Live mode | Consolidated media stream ownership into `LiveInterviewRoom.jsx` and removed pre-interview readiness controls from `InterviewPage.jsx`. |
| Microsoft Edge `speechSynthesis` stalling on `AI Speaking` | Added `speechSynthesis.resume()`, short cancel delay, active utterance ref, and a live `speaking`/`pending` monitor transitioning immediately to `answer_ready` once speech ends. |
| Missing sentences in live speech transcripts | Removed premature `2.7s` silence auto-submit, added `transcriptAccumulator.js` for index deduplication, and implemented `stopListeningAndFlush()` with an editable answer box. |
| Questions exposed before starting interviews | Removed `Generated Question Preview` from Session Summary and cleared pre-populated `Q1` state in both Live and Chatbot rooms. |
| Intermittent Gemini `503`/`429` errors | Added bounded exponential-backoff retry (`MAX_GEMINI_RETRIES = 2`, `0.6s`/`1.2s`) inside `_call_gemini_json()` while failing fast on permanent errors. |
| Repeated questions across sessions | Separated spoken vs. typed Gemini prompts and added user-isolated recent history exclusion with Jaccard token-overlap similarity filtering. |
| Navigation defects found during QA audit | Fixed sidebar Cogniview logo button (`onSelectItem('dashboard')`) and landing-page bottom CTA link (`/register`). |

---

## 15. Experimental Observations & Actual Test Results

### Note on Calibration
Model probability calibration metrics (e.g., Brier score, ECE, reliability diagrams) are **not applicable** to Cogniview because the platform does not train or deploy a custom probabilistic classifier. Instead, system quality is evaluated through deterministic unit/integration tests, API schema validation, production build checks, static linting, and live browser verification.

### Latest Verified Results
| Verification Layer | Command / Scope | Result |
|---|---|---|
| Backend automated suite | `backend\.venv\Scripts\pytest.exe -v` | **48 passed, 0 failed** (`26.70s`) — covers auth, isolation, resume parser/analysis/builder, JD matching, retry/backoff, Live/Chatbot session APIs, verbatim multi-sentence persistence, question deduplication, and question-wise evaluation |
| Frontend unit tests | `node --test src/services/transcriptAccumulator.test.js` | **4 passed, 0 failed** (`158ms`) |
| Frontend production build | `npm.cmd run build` (`vite build`) | **Succeeded** (`2.58s`) |
| Frontend linting | `npm.cmd run lint` (`oxlint`) | **0 errors, 11 warnings** (non-blocking React compiler warnings) |
| Live browser QA verification | `http://127.0.0.1:5173` across `/`, `/dashboard`, `/resume-analyzer`, `/jd-analyzer`, `/resume-builder`, `/interview`, `/performance-analytics`, `/interview-history`, `/account` | **0 console errors**, **0 failed network requests** (`0 / 46`) |
| Physical hardware media testing | Real webcam LED, mic mute/unmute, speaker TTS, and live Web Speech API dictation in Edge/Chrome | **Requires manual testing on physical hardware** (cannot be executed in headless browser automation) |

---

## 16. Conclusion & Future Scope

### Conclusion
Cogniview successfully integrates Generative AI with full-stack engineering to deliver a secure, responsive, and reliable interview preparation platform covering resume analysis, job matching, ATS resume building, dual interview experiences, and grounded question-wise evaluation reports.

### Future Scope
- Sandboxed code execution for Chatbot Technical Interview coding challenges.
- Embedding-based semantic similarity deduplication for larger question histories.
- Server-side profile photo embedding in ATS Resume Builder PDF/DOCX exports.
- Expanded historical analytics and per-topic trend tracking once more scored sessions accumulate.
- Automated accessibility and end-to-end Playwright test coverage.

---

## 17. Installation & Execution Instructions

### Prerequisites
- Python **3.13+**
- Node.js **18+** / npm
- Google Gemini API key

### Backend Setup & Run
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # Configure GEMINI_API_KEY and JWT_SECRET_KEY (do not commit .env)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

### Frontend Setup & Run
```powershell
cd frontend
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1
```

- Frontend: `http://127.0.0.1:5173`
- Backend Health: `http://127.0.0.1:8001/health`
- API Docs: `http://127.0.0.1:8001/docs`

### Running Tests
```powershell
# Backend
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend
cd frontend
node --test src/services/transcriptAccumulator.test.js
npm.cmd run build
npm.cmd run lint
```

---

## Mentor Verification & Sign-Off

> *To be completed during internship review. Do not pre-fill.*

- **Intern Name:** ___________________________
- **Internship Track:** RK Innovex — Generative AI Internship (Task 3)
- **Mentor Name:** ___________________________
- **Review Date:** ___________________________
- **Mentor Signature / Approval:** ___________________________
- **Comments / Feedback:**  
  _________________________________________________________________________  
  _________________________________________________________________________
