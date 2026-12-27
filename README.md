# Cogniview — AI-Powered Intelligent Interview Platform

**RK Innovex Generative AI Internship — Task 3**

Cogniview is a full-stack AI interview preparation platform built with **FastAPI**, **React 19 + Vite + Tailwind CSS**, **SQLite / SQLAlchemy**, and **Google Gemini (`google-genai`)**. It helps candidates analyze resumes, match job descriptions, build ATS-friendly resumes, and practice realistic **Live AI Video** and **Chatbot Technical** interviews with grounded AI evaluation reports.

---

## Key Features

- **User Authentication & Account Management** — Registration, login (JWT + Argon2id password hashing), remember-me, profile management, password change, password reset workflow, and strict per-user data isolation.
- **Dashboard & Analytics** — Real authenticated interview history, completion/status charts, recent activity, and real-data notification bell (`NotificationsDropdown`).
- **AI Resume Analyzer** — PDF/DOCX upload & validation (10 MB max), text extraction (`pypdf` / `python-docx`), structured Gemini candidate profiling, editable profile review, and AI resume quality analysis.
- **Job Description Matching** — Compares the authenticated user's saved candidate profile against any pasted job description with explainable match scoring and skill-gap insights.
- **ATS Resume Builder** — Generates factual, profile-grounded resumes with 9 built-in templates (7 ATS-friendly, 2 creative), live preview, and Unicode-safe PDF/DOCX exports.
- **Mock Interview (`/interview`)** — Unified interview setup flow (not a separate engine) that configures and launches either **Live AI Video Interview** or **Chatbot Technical Interview** with hidden pre-start questions.
- **Live AI Video Interview** — Dark Google Meet-inspired meeting room with `Elena Vance` / `Marcus Vance` portraits, Web Speech API TTS/STT, real hardware camera/mic controls (mute/unmute, camera on/off), duplicate-free transcript accumulation (`transcriptAccumulator.js`), editable authoritative answers, progressive questions, and structured evaluation.
- **Chatbot Technical Interview** — Camera-free, WhatsApp-inspired messaging room supporting open-ended questions, MCQs, and coding challenges (with honest disclosure that automated code execution is disabled), typing indicator, Enter-to-send composer, and session resume.
- **Distinct Fresh Question Generation** — Separate dynamic Gemini prompts for Live (spoken-friendly) vs. Chatbot (typed/MCQ/coding), strict 5-question limit, zero extra adaptive follow-ups, and cross-session history exclusion isolated per user.
- **Evaluation Report** — Overall score, deterministic performance level (`Excellent` / `Strong` / `Developing` / `Needs Improvement`), sub-scores, **question-by-question breakdown** paired strictly with actual submitted answers, strengths, areas for improvement, and preparation suggestions.

---

## Architecture

```text
Cogniview/
├── backend/                  # FastAPI + SQLAlchemy + SQLite + google-genai
│   ├── app/
│   │   ├── core/             # Config, JWT security, Argon2id, auth dependencies
│   │   ├── db/               # SQLite engine & SQLAlchemy models
│   │   ├── routers/          # auth, resume, profile, jd, resume_builder, interviews
│   │   ├── schemas/          # Pydantic v2 validation schemas
│   │   └── services/         # gemini_service, resume_parser, resume_exporter
│   └── tests/                # Pytest automated test suite
├── frontend/                 # React 19 + Vite 8 + Tailwind CSS 4
│   └── src/
│       ├── components/       # Landing, dashboard, auth, resume, jd, interview
│       ├── context/          # AuthContext
│       └── services/         # API clients, voiceService, transcriptAccumulator
└── docs/
    └── COGNIVIEW_Final_Technical_Report.md  # Complete RK Innovex Task 3 Technical Report
```

---

## Setup & Running Locally

### Prerequisites
- Python **3.13+**
- Node.js **18+** / npm
- A Google Gemini API key (`GEMINI_API_KEY`)

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env   # Add your real GEMINI_API_KEY & JWT_SECRET_KEY
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

Health check: `http://127.0.0.1:8001/health` · Swagger UI: `http://127.0.0.1:8001/docs`

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1
```

Open: `http://127.0.0.1:5173`

> **Note:** For Live AI Video Interview voice recognition, use **Microsoft Edge** or **Google Chrome** with a physical microphone and camera.

---

## Running Tests & Quality Checks

```powershell
# Backend tests (48 tests)
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend unit tests, production build & lint
cd frontend
node --test src/services/transcriptAccumulator.test.js
npm.cmd run build
npm.cmd run lint
```

---

## Documentation
See [docs/COGNIVIEW_Final_Technical_Report.md](docs/COGNIVIEW_Final_Technical_Report.md) for the complete RK Innovex Task 3 Technical Report, including Mermaid architecture and workflow diagrams, API reference, database schema, security controls, challenges & solutions, verification evidence, and mentor sign-off section.
