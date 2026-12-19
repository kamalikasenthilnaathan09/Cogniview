from typing import Literal, Optional
from pydantic import BaseModel


class ResumeParseResponse(BaseModel):
    """Response payload returned after extracting text from a resume."""

    success: bool
    filename: str
    file_type: Literal["pdf", "docx"]
    extracted_text: str
    character_count: int
    page_count: Optional[int] = None
