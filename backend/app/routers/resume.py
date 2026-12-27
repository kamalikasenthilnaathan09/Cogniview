from fastapi import APIRouter, Depends, File, HTTPException, UploadFile

from app.core.deps import get_current_user
from app.db.models import User
from app.schemas.resume import (
    ResumeAnalysisRequest,
    ResumeAnalysisResponse,
    ResumeParseResponse,
)
from app.services.gemini_service import GeminiServiceError, analyze_resume_quality
from app.services.resume_parser import ResumeParseError, parse_resume_bytes

MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024  # 10 MB
READ_CHUNK_SIZE = 1024 * 1024  # 1 MB

router = APIRouter(tags=["Resumes"])


async def _read_upload_with_limit(upload: UploadFile, max_bytes: int) -> bytes:
    """Read an uploaded file in chunks while enforcing a strict maximum byte limit."""
    chunks = []
    total_bytes = 0

    while True:
        chunk = await upload.read(READ_CHUNK_SIZE)
        if not chunk:
            break
        total_bytes += len(chunk)
        if total_bytes > max_bytes:
            raise HTTPException(
                status_code=413,
                detail="File exceeds the maximum allowed size of 10 MB.",
            )
        chunks.append(chunk)

    return b"".join(chunks)


@router.post("/parse", response_model=ResumeParseResponse)
async def parse_resume(file: UploadFile = File(...)) -> ResumeParseResponse:
    """Accept a PDF or DOCX resume upload (max 10 MB) and return extracted text."""
    try:
        filename = file.filename or ""
        if not filename.strip():
            raise HTTPException(status_code=400, detail="Uploaded file must have a valid filename.")

        content = await _read_upload_with_limit(file, MAX_FILE_SIZE_BYTES)
        if not content:
            raise HTTPException(status_code=400, detail="The uploaded file is empty.")

        file_type, extracted_text, page_count = parse_resume_bytes(filename, content)

        return ResumeParseResponse(
            success=True,
            filename=filename,
            file_type=file_type,
            extracted_text=extracted_text,
            character_count=len(extracted_text),
            page_count=page_count,
        )
    except ResumeParseError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc
    finally:
        await file.close()


@router.post("/analyze", response_model=ResumeAnalysisResponse)
def analyze_resume(
    payload: ResumeAnalysisRequest,
    _current_user: User = Depends(get_current_user),
) -> ResumeAnalysisResponse:
    """Evaluate extracted resume text using Gemini without storing duplicate profiles."""
    try:
        analysis = analyze_resume_quality(payload.resume_text)
    except GeminiServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    return ResumeAnalysisResponse(
        success=True,
        filename=payload.filename,
        file_type=payload.file_type,
        analysis=analysis,
    )
