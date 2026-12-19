from io import BytesIO
from pathlib import Path
from typing import Literal, Optional, Tuple
import zipfile

from docx import Document
from docx.opc.exceptions import PackageNotFoundError
from pypdf import PdfReader
from pypdf.errors import PdfReadError

ALLOWED_EXTENSIONS = {".pdf", ".docx"}


class ResumeParseError(Exception):
    """Raised when a resume file fails validation or text extraction."""

    def __init__(self, status_code: int, detail: str) -> None:
        self.status_code = status_code
        self.detail = detail
        super().__init__(detail)


def validate_file_type_and_signature(filename: str, content: bytes) -> Literal["pdf", "docx"]:
    """Validate both filename extension and binary file signature."""
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ResumeParseError(
            status_code=415,
            detail="Unsupported file format. Only PDF (.pdf) and DOCX (.docx) files are accepted.",
        )

    if ext == ".pdf":
        # PDF specification allows the %PDF- header within the first 1024 bytes
        if b"%PDF-" not in content[:1024]:
            raise ResumeParseError(
                status_code=400,
                detail="Invalid PDF file. File content does not match the PDF signature.",
            )
        return "pdf"

    # DOCX files are ZIP archives containing OOXML entries
    if not content.startswith(b"PK\x03\x04") or not zipfile.is_zipfile(BytesIO(content)):
        raise ResumeParseError(
            status_code=400,
            detail="Invalid DOCX file. File content does not match a valid Word document archive.",
        )

    try:
        with zipfile.ZipFile(BytesIO(content)) as archive:
            names = set(archive.namelist())
            if "[Content_Types].xml" not in names or "word/document.xml" not in names:
                raise ResumeParseError(
                    status_code=400,
                    detail="Invalid DOCX file. Required Word document structure is missing.",
                )
    except zipfile.BadZipFile as exc:
        raise ResumeParseError(
            status_code=400,
            detail="Invalid or corrupted DOCX archive.",
        ) from exc

    return "docx"


def extract_text_from_pdf(file_bytes: bytes) -> Tuple[str, int]:
    """Extract text from all pages of a PDF file using pypdf."""
    try:
        reader = PdfReader(BytesIO(file_bytes))
    except PdfReadError as exc:
        raise ResumeParseError(
            status_code=422,
            detail="Unable to read the PDF file. It may be corrupted or malformed.",
        ) from exc
    except Exception as exc:
        raise ResumeParseError(
            status_code=422,
            detail="Unable to process the PDF file.",
        ) from exc

    if reader.is_encrypted:
        raise ResumeParseError(
            status_code=422,
            detail="Encrypted or password-protected PDFs are not supported. Please upload an unencrypted PDF.",
        )

    page_count = len(reader.pages)
    if page_count == 0:
        raise ResumeParseError(
            status_code=422,
            detail="The uploaded PDF contains no pages.",
        )

    pages_text = []
    try:
        for page in reader.pages:
            text = page.extract_text() or ""
            cleaned = text.strip()
            if cleaned:
                pages_text.append(cleaned)
    except Exception as exc:
        raise ResumeParseError(
            status_code=422,
            detail="Failed while extracting text from the PDF pages. The file may be corrupted.",
        ) from exc

    combined_text = "\n\n".join(pages_text).strip()
    if not combined_text:
        raise ResumeParseError(
            status_code=422,
            detail="No usable text could be extracted from this PDF. Image-only or scanned PDFs are not supported without OCR.",
        )

    return combined_text, page_count


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract paragraph and table text from a DOCX file using python-docx."""
    try:
        doc = Document(BytesIO(file_bytes))
    except (PackageNotFoundError, zipfile.BadZipFile) as exc:
        raise ResumeParseError(
            status_code=422,
            detail="Unable to read the DOCX file. It may be corrupted or malformed.",
        ) from exc
    except Exception as exc:
        raise ResumeParseError(
            status_code=422,
            detail="Unable to process the DOCX file.",
        ) from exc

    sections = []

    for paragraph in doc.paragraphs:
        text = paragraph.text.strip()
        if text:
            sections.append(text)

    for table in doc.tables:
        for row in table.rows:
            cells = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if cells:
                sections.append(" | ".join(cells))

    combined_text = "\n".join(sections).strip()
    if not combined_text:
        raise ResumeParseError(
            status_code=422,
            detail="No usable text could be extracted from this DOCX file.",
        )

    return combined_text


def parse_resume_bytes(filename: str, content: bytes) -> Tuple[Literal["pdf", "docx"], str, Optional[int]]:
    """Validate and extract text from uploaded PDF or DOCX bytes."""
    file_type = validate_file_type_and_signature(filename, content)
    if file_type == "pdf":
        extracted_text, page_count = extract_text_from_pdf(content)
        return file_type, extracted_text, page_count

    extracted_text = extract_text_from_docx(content)
    return file_type, extracted_text, None
