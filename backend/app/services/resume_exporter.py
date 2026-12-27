from io import BytesIO
import re
import textwrap
from typing import Dict, List, Optional, Tuple

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Inches, Pt, RGBColor

from app.schemas.resume_builder import AtsResumeDocument, ResumeTemplateId

_NON_WINANSI_MAP = str.maketrans(
    {
        "\u2192": "->",
        "\u2190": "<-",
        "\u2194": "<->",
        "\u2265": ">=",
        "\u2264": "<=",
        "\u2260": "!=",
        "\u2248": "~=",
        "\u00a0": " ",
        "\u200b": "",
        "\u200c": "",
        "\u200d": "",
        "\ufeff": "",
        "\u2010": "-",
        "\u2011": "-",
        "\u2012": "-",
        "\u2212": "-",
        "\u2043": "-",
        "\u25aa": "-",
        "\u25cf": "-",
    }
)

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def _sanitize_xml_text(text: str) -> str:
    """Preserve full Unicode while stripping control characters invalid in DOCX XML."""
    return _CONTROL_CHARS_RE.sub("", text or "")


def _prepare_winansi_text(text: str) -> str:
    """Normalize text for PDF WinAnsiEncoding (cp1252), preserving em/en dashes and punctuation."""
    cleaned = _sanitize_xml_text(text).translate(_NON_WINANSI_MAP)
    return cleaned.encode("cp1252", "replace").decode("cp1252")


def _pdf_escape_winansi(text: str) -> bytes:
    """Encode text as cp1252 bytes and escape PDF literal string delimiters."""
    raw = _sanitize_xml_text(text).translate(_NON_WINANSI_MAP).encode("cp1252", "replace")
    out = bytearray()
    for byte in raw:
        if byte in (0x5C, 0x28, 0x29):
            out.append(0x5C)
        out.append(byte)
    return bytes(out)


def safe_resume_filename(full_name: str, template: ResumeTemplateId, ext: str) -> str:
    base = re.sub(r"[^A-Za-z0-9]+", "_", (full_name or "").strip()).strip("_")
    if not base:
        base = "Cogniview_Candidate"
    return f"{base}_Resume_{template.capitalize()}.{ext}"


def _contact_parts(resume: AtsResumeDocument) -> List[str]:
    return [
        _sanitize_xml_text(part).strip()
        for part in [
            resume.email,
            resume.phone,
            resume.location,
            resume.linkedin_or_portfolio,
        ]
        if part and part.strip()
    ]


def _set_paragraph_shading(paragraph, hex_fill: str) -> None:
    pPr = paragraph._p.get_or_add_pPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_fill}"/>')
    pPr.append(shd)


def _set_paragraph_bottom_border(paragraph, hex_color: str, size: str = "6") -> None:
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}>'
        f'<w:bottom w:val="single" w:sz="{size}" w:space="4" w:color="{hex_color}"/>'
        f"</w:pBdr>"
    )
    pPr.append(pBdr)


def _set_cell_shading(cell, hex_fill: str) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_fill}"/>')
    tcPr.append(shd)


def _set_cell_margins(cell, top=120, bottom=120, left=160, right=160) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for side, val in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def _remove_table_borders(table) -> None:
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="none"/><w:left w:val="none"/><w:bottom w:val="none"/>'
        '<w:right w:val="none"/><w:insideH w:val="none"/><w:insideV w:val="none"/>'
        "</w:tblBorders>"
    )
    tblPr.append(borders)


_DOCX_THEMES: Dict[str, dict] = {
    "minimalist": {
        "font": "Arial",
        "size": 10.0,
        "margin": 0.80,
        "accent": RGBColor(15, 23, 42),
        "accent_hex": "CBD5E1",
        "header_fill": None,
        "centered": False,
    },
    "modern-creative": {
        "font": "Calibri",
        "size": 10.5,
        "margin": 0.55,
        "accent": RGBColor(109, 40, 217),
        "accent_hex": "C4B5FD",
        "header_fill": "5B21B6",
        "centered": False,
    },
    "professional": {
        "font": "Calibri",
        "size": 10.5,
        "margin": 0.72,
        "accent": RGBColor(30, 58, 138),
        "accent_hex": "1E3A8A",
        "header_fill": None,
        "centered": False,
    },
    "student-fresher": {
        "font": "Calibri",
        "size": 10.5,
        "margin": 0.70,
        "accent": RGBColor(67, 56, 202),
        "accent_hex": "A5B4FC",
        "header_fill": "EEF2FF",
        "centered": False,
    },
    "elegant": {
        "font": "Georgia",
        "size": 10.5,
        "margin": 0.75,
        "accent": RGBColor(131, 24, 67),
        "accent_hex": "FBCFE8",
        "header_fill": "FFF1F2",
        "centered": True,
    },
    "technology": {
        "font": "Calibri",
        "size": 10.5,
        "margin": 0.70,
        "accent": RGBColor(15, 118, 110),
        "accent_hex": "5EEAD4",
        "header_fill": None,
        "centered": False,
    },
    "classic": {
        "font": "Georgia",
        "size": 10.5,
        "margin": 0.75,
        "accent": RGBColor(15, 23, 42),
        "accent_hex": "94A3B8",
        "header_fill": None,
        "centered": True,
    },
    "modern": {
        "font": "Calibri",
        "size": 10.5,
        "margin": 0.72,
        "accent": RGBColor(91, 33, 182),
        "accent_hex": "DDD6FE",
        "header_fill": None,
        "centered": False,
    },
    "compact": {
        "font": "Arial",
        "size": 9.5,
        "margin": 0.52,
        "accent": RGBColor(30, 41, 59),
        "accent_hex": "CBD5E1",
        "header_fill": None,
        "centered": False,
    },
}


def build_resume_docx(resume: AtsResumeDocument, template: ResumeTemplateId) -> bytes:
    """Generate a polished DOCX document matching each template's design."""
    theme = _DOCX_THEMES.get(template, _DOCX_THEMES["classic"])
    doc = Document()

    margin = theme["margin"]
    for section in doc.sections:
        section.top_margin = Inches(margin)
        section.bottom_margin = Inches(margin)
        section.left_margin = Inches(margin)
        section.right_margin = Inches(margin)

    base_font = theme["font"]
    body_size = theme["size"]
    accent_color = theme["accent"]
    accent_hex = theme["accent_hex"]

    normal_style = doc.styles["Normal"]
    normal_style.font.name = base_font
    normal_style.font.size = Pt(body_size)
    normal_style.font.color.rgb = RGBColor(30, 41, 59)

    def add_heading_to(container, title: str, *, small: bool = False) -> None:
        p = container.add_paragraph()
        p.paragraph_format.space_before = Pt(6 if template == "compact" else 10)
        p.paragraph_format.space_after = Pt(2 if template == "compact" else 4)
        p.paragraph_format.keep_with_next = True
        _set_paragraph_bottom_border(p, accent_hex, size="8" if template == "professional" else "4")
        run = p.add_run(_sanitize_xml_text(title.upper()))
        run.bold = True
        run.font.name = base_font
        run.font.size = Pt(9.5 if small or template == "compact" else 10.5)
        run.font.color.rgb = accent_color

    def add_bullet_to(container, text: str) -> None:
        cleaned = _sanitize_xml_text(text).strip()
        if not cleaned:
            return
        p = container.add_paragraph(style="List Bullet")
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(1.5 if template == "compact" else 2.5)
        run = p.add_run(cleaned)
        run.font.name = base_font
        run.font.size = Pt(body_size)

    # Creative Modern Sidebar Layout in DOCX
    if template == "modern-creative":
        banner = doc.add_table(rows=1, cols=1)
        _remove_table_borders(banner)
        bcell = banner.cell(0, 0)
        bcell.width = Inches(7.4)
        _set_cell_shading(bcell, "5B21B6")
        _set_cell_margins(bcell, top=180, bottom=180, left=220, right=220)
        bp = bcell.paragraphs[0]
        bp.paragraph_format.space_after = Pt(2)
        nr = bp.add_run(_sanitize_xml_text(resume.full_name).strip() or "Candidate Name")
        nr.bold = True
        nr.font.name = base_font
        nr.font.size = Pt(20)
        nr.font.color.rgb = RGBColor(255, 255, 255)
        if resume.headline.strip():
            hp = bcell.add_paragraph()
            hp.paragraph_format.space_after = Pt(2)
            hr = hp.add_run(_sanitize_xml_text(resume.headline).strip())
            hr.font.name = base_font
            hr.font.size = Pt(11)
            hr.font.color.rgb = RGBColor(237, 233, 254)

        spacer = doc.add_paragraph()
        spacer.paragraph_format.space_before = Pt(0)
        spacer.paragraph_format.space_after = Pt(4)

        layout = doc.add_table(rows=1, cols=2)
        _remove_table_borders(layout)
        left_cell, right_cell = layout.cell(0, 0), layout.cell(0, 1)
        left_cell.width = Inches(2.45)
        right_cell.width = Inches(4.95)
        _set_cell_shading(left_cell, "F5F3FF")
        _set_cell_margins(left_cell, top=160, bottom=160, left=160, right=160)
        _set_cell_margins(right_cell, top=120, bottom=120, left=200, right=80)

        # Remove initial empty paragraph spacing cleanly
        left_cell.paragraphs[0].paragraph_format.space_after = Pt(0)
        right_cell.paragraphs[0].paragraph_format.space_after = Pt(0)

        contacts = _contact_parts(resume)
        if contacts:
            add_heading_to(left_cell, "Contact", small=True)
            for c in contacts:
                cp = left_cell.add_paragraph()
                cp.paragraph_format.space_after = Pt(2)
                cr = cp.add_run(c)
                cr.font.name = base_font
                cr.font.size = Pt(9.0)
                cr.font.color.rgb = RGBColor(51, 65, 85)

        if resume.skills:
            add_heading_to(left_cell, "Skills", small=True)
            for sk in resume.skills:
                if sk.strip():
                    sp = left_cell.add_paragraph()
                    sp.paragraph_format.space_after = Pt(2)
                    sr = sp.add_run(f"• {_sanitize_xml_text(sk).strip()}")
                    sr.font.name = base_font
                    sr.font.size = Pt(9.5)
                    sr.font.color.rgb = RGBColor(30, 41, 59)

        if resume.education:
            add_heading_to(left_cell, "Education", small=True)
            for edu in resume.education:
                parts = [_sanitize_xml_text(p).strip() for p in [edu.degree, edu.institution, edu.year] if p and p.strip()]
                if parts:
                    ep = left_cell.add_paragraph()
                    ep.paragraph_format.space_after = Pt(3)
                    er = ep.add_run(" — ".join(parts))
                    er.font.name = base_font
                    er.font.size = Pt(9.0)

        if resume.certifications:
            add_heading_to(left_cell, "Certifications", small=True)
            for cert in resume.certifications:
                add_bullet_to(left_cell, cert)

        if resume.summary.strip():
            add_heading_to(right_cell, "Professional Summary")
            sp = right_cell.add_paragraph()
            sp.paragraph_format.space_after = Pt(4)
            sr = sp.add_run(_sanitize_xml_text(resume.summary).strip())
            sr.font.name = base_font
            sr.font.size = Pt(body_size)

        if resume.experience:
            add_heading_to(right_cell, "Work Experience")
            for exp in resume.experience:
                title_parts = [_sanitize_xml_text(p).strip() for p in [exp.role, exp.company] if p and p.strip()]
                if title_parts or exp.duration.strip():
                    ep = right_cell.add_paragraph()
                    ep.paragraph_format.space_before = Pt(3)
                    ep.paragraph_format.space_after = Pt(1.5)
                    er = ep.add_run(" — ".join(title_parts) if title_parts else "Role")
                    er.bold = True
                    er.font.name = base_font
                    er.font.size = Pt(body_size)
                    if exp.duration.strip():
                        dr = ep.add_run(f"  ({_sanitize_xml_text(exp.duration).strip()})")
                        dr.font.name = base_font
                        dr.font.size = Pt(body_size - 0.5)
                        dr.font.color.rgb = RGBColor(100, 116, 139)
                for bullet in exp.bullets:
                    add_bullet_to(right_cell, bullet)

        if resume.projects:
            add_heading_to(right_cell, "Projects")
            for proj in resume.projects:
                if proj.name.strip() or proj.technologies.strip():
                    pp = right_cell.add_paragraph()
                    pp.paragraph_format.space_before = Pt(3)
                    pp.paragraph_format.space_after = Pt(1.5)
                    pr = pp.add_run(_sanitize_xml_text(proj.name).strip() or "Project")
                    pr.bold = True
                    pr.font.name = base_font
                    pr.font.size = Pt(body_size)
                    if proj.technologies.strip():
                        tr = pp.add_run(f"  |  {_sanitize_xml_text(proj.technologies).strip()}")
                        tr.font.name = base_font
                        tr.font.size = Pt(body_size - 0.5)
                        tr.font.color.rgb = RGBColor(100, 116, 139)
                for bullet in proj.bullets:
                    add_bullet_to(right_cell, bullet)

        buf = BytesIO()
        doc.save(buf)
        return buf.getvalue()

    # Standard Single-Column (7 ATS-Friendly + Elegant Editorial)
    align = WD_ALIGN_PARAGRAPH.CENTER if theme["centered"] else WD_ALIGN_PARAGRAPH.LEFT

    name_p = doc.add_paragraph()
    name_p.alignment = align
    name_p.paragraph_format.space_after = Pt(2)
    if theme["header_fill"]:
        _set_paragraph_shading(name_p, theme["header_fill"])
    name_run = name_p.add_run(_sanitize_xml_text(resume.full_name).strip() or "Candidate Name")
    name_run.bold = True
    name_run.font.name = base_font
    name_run.font.size = Pt(17 if template == "compact" else 19)
    name_run.font.color.rgb = accent_color

    if resume.headline.strip():
        hl_p = doc.add_paragraph()
        hl_p.alignment = align
        hl_p.paragraph_format.space_after = Pt(2)
        if theme["header_fill"]:
            _set_paragraph_shading(hl_p, theme["header_fill"])
        hl_run = hl_p.add_run(_sanitize_xml_text(resume.headline).strip())
        hl_run.font.name = base_font
        hl_run.font.size = Pt(body_size + 0.5)
        hl_run.font.color.rgb = RGBColor(71, 85, 105)

    contacts = _contact_parts(resume)
    if contacts:
        c_p = doc.add_paragraph()
        c_p.alignment = align
        c_p.paragraph_format.space_after = Pt(6)
        if theme["header_fill"]:
            _set_paragraph_shading(c_p, theme["header_fill"])
        _set_paragraph_bottom_border(c_p, accent_hex, size="10" if template in ("professional", "technology") else "6")
        c_run = c_p.add_run("  |  ".join(contacts))
        c_run.font.name = base_font
        c_run.font.size = Pt(9.5)
        c_run.font.color.rgb = RGBColor(71, 85, 105)

    def render_summary() -> None:
        if resume.summary.strip():
            add_heading_to(doc, "Professional Summary")
            s_p = doc.add_paragraph()
            s_p.paragraph_format.space_after = Pt(3)
            if template == "elegant":
                _set_paragraph_shading(s_p, "FFF1F2")
            s_run = s_p.add_run(_sanitize_xml_text(resume.summary).strip())
            s_run.font.name = base_font
            s_run.font.size = Pt(body_size)

    def render_skills() -> None:
        if resume.skills:
            add_heading_to(doc, "Technical Skills" if template == "technology" else "Skills")
            sk_p = doc.add_paragraph()
            sk_p.paragraph_format.space_after = Pt(3)
            sk_run = sk_p.add_run(", ".join(_sanitize_xml_text(s).strip() for s in resume.skills if s.strip()))
            sk_run.font.name = base_font
            sk_run.font.size = Pt(body_size)

    def render_experience() -> None:
        if resume.experience:
            add_heading_to(doc, "Work Experience")
            for exp in resume.experience:
                title_parts = [_sanitize_xml_text(p).strip() for p in [exp.role, exp.company] if p and p.strip()]
                if title_parts or exp.duration.strip():
                    ep = doc.add_paragraph()
                    ep.paragraph_format.space_before = Pt(3)
                    ep.paragraph_format.space_after = Pt(1.5)
                    ep.paragraph_format.keep_with_next = True
                    er = ep.add_run(" — ".join(title_parts) if title_parts else "Role")
                    er.bold = True
                    er.font.name = base_font
                    er.font.size = Pt(body_size)
                    if exp.duration.strip():
                        dr = ep.add_run(f"  ({_sanitize_xml_text(exp.duration).strip()})")
                        dr.font.name = base_font
                        dr.font.size = Pt(body_size - 0.5)
                        dr.font.color.rgb = RGBColor(100, 116, 139)
                for bullet in exp.bullets:
                    add_bullet_to(doc, bullet)

    def render_projects() -> None:
        if resume.projects:
            add_heading_to(doc, "Projects")
            for proj in resume.projects:
                if proj.name.strip() or proj.technologies.strip():
                    pp = doc.add_paragraph()
                    pp.paragraph_format.space_before = Pt(3)
                    pp.paragraph_format.space_after = Pt(1.5)
                    pp.paragraph_format.keep_with_next = True
                    pr = pp.add_run(_sanitize_xml_text(proj.name).strip() or "Project")
                    pr.bold = True
                    pr.font.name = base_font
                    pr.font.size = Pt(body_size)
                    if proj.technologies.strip():
                        tr = pp.add_run(f"  |  {_sanitize_xml_text(proj.technologies).strip()}")
                        tr.font.name = base_font
                        tr.font.size = Pt(body_size - 0.5)
                        tr.font.color.rgb = RGBColor(100, 116, 139)
                for bullet in proj.bullets:
                    add_bullet_to(doc, bullet)

    def render_education() -> None:
        if resume.education:
            add_heading_to(doc, "Education")
            for edu in resume.education:
                parts = [_sanitize_xml_text(p).strip() for p in [edu.degree, edu.institution, edu.year] if p and p.strip()]
                if parts:
                    edp = doc.add_paragraph()
                    edp.paragraph_format.space_after = Pt(2)
                    edr = edp.add_run(" — ".join(parts))
                    edr.font.name = base_font
                    edr.font.size = Pt(body_size)

    def render_certifications() -> None:
        if resume.certifications:
            add_heading_to(doc, "Certifications")
            for cert in resume.certifications:
                add_bullet_to(doc, cert)

    render_summary()
    if template == "student-fresher":
        render_education()
        render_skills()
        render_projects()
        render_experience()
    elif template == "technology":
        render_skills()
        render_projects()
        render_experience()
        render_education()
    else:
        render_skills()
        render_experience()
        render_projects()
        render_education()
    render_certifications()

    buf = BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _estimate_text_width(text: str, font_size: float, bold: bool = False) -> float:
    narrow = set("ijlI1.,;:'\"|! ")
    wide = set("mwMWGOQD@%&#")
    factor = 1.06 if bold else 1.0
    total = 0.0
    for ch in text:
        if ch in narrow:
            total += 0.28
        elif ch in wide:
            total += 0.78
        elif ch.isupper():
            total += 0.64
        else:
            total += 0.50
    return total * font_size * factor


def _wrap_by_width(
    text: str,
    max_width_pts: float,
    font_size: float,
    *,
    bold: bool = False,
) -> List[str]:
    cleaned = _prepare_winansi_text(text).strip()
    if not cleaned:
        return []

    avg_char_pts = font_size * (0.56 if bold else 0.52)
    approx_chars = max(18, int(max_width_pts / avg_char_pts))
    candidates = textwrap.wrap(
        cleaned,
        width=approx_chars,
        break_long_words=True,
        break_on_hyphens=True,
    )
    if not candidates:
        return [cleaned]

    final_lines: List[str] = []
    for line in candidates:
        est = _estimate_text_width(line, font_size, bold=bold)
        if est <= max_width_pts:
            final_lines.append(line)
        else:
            sub_width = max(14, int(len(line) * (max_width_pts / est)))
            final_lines.extend(
                textwrap.wrap(line, width=sub_width, break_long_words=True, break_on_hyphens=True)
            )
    return final_lines


_PDF_ACCENT: Dict[str, Tuple[float, float, float]] = {
    "minimalist": (0.06, 0.09, 0.16),
    "modern": (0.36, 0.13, 0.71),
    "modern-creative": (0.43, 0.16, 0.85),
    "professional": (0.12, 0.23, 0.54),
    "elegant": (0.51, 0.09, 0.26),
    "technology": (0.06, 0.46, 0.43),
    "student-fresher": (0.26, 0.22, 0.79),
    "classic": (0.06, 0.09, 0.16),
    "compact": (0.12, 0.16, 0.23),
}


def _assemble_pdf(pages: List[List[bytes]], page_w: float, page_h: float) -> bytes:
    objects: List[bytes] = []
    objects.append(b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n")

    page_obj_ids: List[int] = []
    next_id = 5
    page_entries: List[Tuple[int, int, bytes]] = []
    for ops in pages:
        stream_bytes = b"\n".join(ops)
        page_id = next_id
        content_id = next_id + 1
        next_id += 2
        page_obj_ids.append(page_id)
        page_entries.append((page_id, content_id, stream_bytes))

    kids_str = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
    objects.append(
        f"2 0 obj << /Type /Pages /Kids [{kids_str}] /Count {len(page_obj_ids)} >> endobj\n".encode("ascii")
    )
    objects.append(
        b"3 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> endobj\n"
    )
    objects.append(
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >> endobj\n"
    )

    for page_id, content_id, stream_bytes in page_entries:
        objects.append(
            (
                f"{page_id} 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 {int(page_w)} {int(page_h)}] "
                f"/Contents {content_id} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >> endobj\n"
            ).encode("ascii")
        )
        objects.append(
            f"{content_id} 0 obj << /Length {len(stream_bytes)} >> stream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream endobj\n"
        )

    out = bytearray(b"%PDF-1.4\n")
    offsets: List[int] = []
    for obj in objects:
        offsets.append(len(out))
        out.extend(obj)

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("ascii"))
    for off in offsets:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
    out.extend(
        f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("ascii")
    )
    return bytes(out)


def _build_modern_creative_pdf(resume: AtsResumeDocument) -> bytes:
    """Two-column Canva-inspired PDF with violet header banner and lavender sidebar."""
    page_w = 612.0
    page_h = 792.0
    banner_h = 84.0
    sidebar_x = 28.0
    sidebar_w = 178.0
    main_x = 224.0
    main_w = page_w - main_x - 34.0
    bottom_y = 38.0

    ops: List[bytes] = []

    # Top violet banner
    ops.append(f"0.43 0.16 0.85 rg 0 {page_h - banner_h:.1f} {page_w:.1f} {banner_h:.1f} re f".encode("ascii"))
    # Lavender left sidebar background
    ops.append(
        f"0.96 0.95 1.00 rg {sidebar_x - 10:.1f} 28.0 {sidebar_w + 18:.1f} {page_h - banner_h - 42:.1f} re f".encode("ascii")
    )

    def emit_line(text: str, x: float, y: float, font: str, size: float, color: Tuple[float, float, float]) -> None:
        r, g, b = color
        encoded = _pdf_escape_winansi(text)
        ops.append(
            f"BT /{font} {size:.1f} Tf {r:.2f} {g:.2f} {b:.2f} rg {x:.1f} {y:.1f} Td (".encode("ascii")
            + encoded
            + b") Tj ET"
        )

    # Banner Name & Headline
    name_lines = _wrap_by_width(resume.full_name.strip() or "Candidate Name", page_w - 64.0, 20.0, bold=True)
    by = page_h - 34.0
    for line in name_lines[:2]:
        emit_line(line, 34.0, by, "F2", 20.0, (1.0, 1.0, 1.0))
        by -= 22.0
    if resume.headline.strip():
        for line in _wrap_by_width(resume.headline.strip(), page_w - 64.0, 11.0)[:1]:
            emit_line(line, 34.0, by, "F1", 11.0, (0.93, 0.91, 1.0))

    # Left Sidebar Content
    sy = page_h - banner_h - 28.0
    accent = (0.43, 0.16, 0.85)
    dark = (0.12, 0.16, 0.23)
    muted = (0.28, 0.33, 0.41)

    def side_heading(title: str) -> None:
        nonlocal sy
        sy -= 6.0
        emit_line(title.upper(), sidebar_x, sy, "F2", 9.5, accent)
        ops.append(
            f"0.75 w 0.82 0.76 0.98 RG {sidebar_x:.1f} {sy - 4:.1f} m {sidebar_x + sidebar_w - 8:.1f} {sy - 4:.1f} l S".encode("ascii")
        )
        sy -= 16.0

    contacts = _contact_parts(resume)
    if contacts:
        side_heading("Contact")
        for c in contacts:
            for line in _wrap_by_width(c, sidebar_w - 8.0, 8.8):
                if sy < bottom_y:
                    break
                emit_line(line, sidebar_x, sy, "F1", 8.8, muted)
                sy -= 11.5

    if resume.skills and sy > bottom_y + 20:
        side_heading("Skills")
        for sk in resume.skills:
            if not sk.strip() or sy < bottom_y:
                continue
            for line in _wrap_by_width(f"- {sk.strip()}", sidebar_w - 8.0, 9.0):
                if sy < bottom_y:
                    break
                emit_line(line, sidebar_x, sy, "F1", 9.0, dark)
                sy -= 12.0

    if resume.education and sy > bottom_y + 20:
        side_heading("Education")
        for edu in resume.education:
            parts = [p.strip() for p in [edu.degree, edu.institution, edu.year] if p and p.strip()]
            if parts:
                for line in _wrap_by_width(" — ".join(parts), sidebar_w - 8.0, 8.8):
                    if sy < bottom_y:
                        break
                    emit_line(line, sidebar_x, sy, "F1", 8.8, dark)
                    sy -= 11.5

    if resume.certifications and sy > bottom_y + 20:
        side_heading("Certifications")
        for cert in resume.certifications:
            for line in _wrap_by_width(f"- {cert.strip()}", sidebar_w - 8.0, 8.8):
                if sy < bottom_y:
                    break
                emit_line(line, sidebar_x, sy, "F1", 8.8, dark)
                sy -= 11.5

    # Right Main Column Content (supports multi-page overflow cleanly)
    pages: List[List[bytes]] = [ops]
    my = page_h - banner_h - 28.0

    def ensure_main_space(needed: float) -> None:
        nonlocal my
        if my - needed < bottom_y:
            pages.append([])
            my = page_h - 46.0

    def emit_main(text: str, x: float, font: str, size: float, dy: float, color: Tuple[float, float, float]) -> None:
        nonlocal my
        ensure_main_space(dy)
        r, g, b = color
        encoded = _pdf_escape_winansi(text)
        pages[-1].append(
            f"BT /{font} {size:.1f} Tf {r:.2f} {g:.2f} {b:.2f} rg {x:.1f} {my:.1f} Td (".encode("ascii")
            + encoded
            + b") Tj ET"
        )
        my -= dy

    def main_heading(title: str) -> None:
        nonlocal my
        my -= 5.0
        ensure_main_space(22.0)
        emit_main(title.upper(), main_x, "F2", 10.5, 13.0, accent)
        pages[-1].append(
            f"0.8 w 0.85 0.80 0.98 RG {main_x:.1f} {my + 6:.1f} m {main_x + main_w:.1f} {my + 6:.1f} l S".encode("ascii")
        )
        my -= 4.0

    def main_wrapped(text: str, *, indent: float = 0.0, prefix: str = "", font: str = "F1") -> None:
        cleaned = (text or "").strip()
        if not cleaned:
            return
        pw = _estimate_text_width(prefix, 10.0, bold=(font == "F2")) if prefix else 0.0
        for idx, line in enumerate(_wrap_by_width(cleaned, main_w - indent - pw, 10.0, bold=(font == "F2"))):
            text_out = f"{prefix}{line}" if (prefix and idx == 0) else line
            x_out = main_x + indent + (0.0 if idx == 0 else pw)
            emit_main(text_out, x_out, font, 10.0, 13.5, dark)

    if resume.summary.strip():
        main_heading("Professional Summary")
        main_wrapped(resume.summary.strip())

    if resume.experience:
        main_heading("Work Experience")
        for exp in resume.experience:
            title_parts = [p.strip() for p in [exp.role, exp.company] if p and p.strip()]
            header_line = " — ".join(title_parts) if title_parts else ""
            if exp.duration.strip():
                header_line = f"{header_line} ({exp.duration.strip()})" if header_line else exp.duration.strip()
            if header_line:
                main_wrapped(header_line, font="F2")
            for bullet in exp.bullets:
                main_wrapped(bullet, indent=8.0, prefix="- ")

    if resume.projects:
        main_heading("Projects")
        for proj in resume.projects:
            header_line = proj.name.strip()
            if proj.technologies.strip():
                header_line = f"{header_line}  |  {proj.technologies.strip()}" if header_line else proj.technologies.strip()
            if header_line:
                main_wrapped(header_line, font="F2")
            for bullet in proj.bullets:
                main_wrapped(bullet, indent=8.0, prefix="- ")

    return _assemble_pdf(pages, page_w, page_h)


def build_resume_pdf(resume: AtsResumeDocument, template: ResumeTemplateId) -> bytes:
    """Generate a valid PDF 1.4 document matching the selected template's design."""
    if template == "modern-creative":
        return _build_modern_creative_pdf(resume)

    page_w = 612.0
    page_h = 792.0
    margin_x = 38.0 if template == "compact" else (54.0 if template == "minimalist" else 48.0)
    usable_w = page_w - (2.0 * margin_x)
    top_y = page_h - (38.0 if template == "compact" else 46.0)
    bottom_y = 38.0 if template == "compact" else 44.0
    body_size = 9.5 if template == "compact" else 10.25
    line_step = 12.2 if template == "compact" else 13.8

    pages: List[List[bytes]] = [[]]
    y = top_y
    accent_rgb = _PDF_ACCENT.get(template, (0.06, 0.09, 0.16))

    # Header tinted box for Student/Fresher and Elegant
    if template in ("student-fresher", "elegant"):
        fill = "0.93 0.95 1.00" if template == "student-fresher" else "1.00 0.95 0.96"
        pages[0].append(
            f"{fill} rg {margin_x - 10:.1f} {page_h - 118:.1f} {usable_w + 20:.1f} 84.0 re f".encode("ascii")
        )
        y -= 10.0

    def ensure_space(needed: float) -> None:
        nonlocal y
        if y - needed < bottom_y:
            pages.append([])
            y = top_y

    def draw_text_line(
        text: str,
        *,
        font: str = "F1",
        size: float = body_size,
        x: float = margin_x,
        dy: float = line_step,
        color: Tuple[float, float, float] = (0.12, 0.16, 0.23),
        centered: bool = False,
    ) -> None:
        nonlocal y
        ensure_space(dy)
        draw_x = x
        if centered:
            est_w = _estimate_text_width(text, size, bold=(font == "F2"))
            draw_x = max(margin_x, (page_w - est_w) / 2.0)
        r, g, b = color
        encoded = _pdf_escape_winansi(text)
        op = (
            f"BT /{font} {size:.1f} Tf {r:.2f} {g:.2f} {b:.2f} rg {draw_x:.1f} {y:.1f} Td (".encode("ascii")
            + encoded
            + b") Tj ET"
        )
        pages[-1].append(op)
        y -= dy

    def draw_heading(title: str) -> None:
        nonlocal y
        y -= 4.0 if template == "compact" else 6.0
        ensure_space(24.0)
        draw_text_line(
            title.upper(),
            font="F2",
            size=9.8 if template == "compact" else 10.8,
            dy=13.0,
            color=accent_rgb,
        )
        r, g, b = accent_rgb
        rule_w = "1.2" if template in ("professional", "technology") else "0.7"
        pages[-1].append(
            f"{rule_w} w {r:.2f} {g:.2f} {b:.2f} RG {margin_x:.1f} {y + 6:.1f} m {page_w - margin_x:.1f} {y + 6:.1f} l S".encode("ascii")
        )
        y -= 4.0

    def draw_wrapped(
        text: str,
        *,
        indent: float = 0.0,
        prefix: str = "",
        font: str = "F1",
        size: float = body_size,
        dy: float = line_step,
        color: Tuple[float, float, float] = (0.12, 0.16, 0.23),
        centered: bool = False,
    ) -> None:
        cleaned = (text or "").strip()
        if not cleaned:
            return
        prefix_w = _estimate_text_width(prefix, size, bold=(font == "F2")) if prefix else 0.0
        lines = _wrap_by_width(cleaned, usable_w - indent - prefix_w, size, bold=(font == "F2"))
        for idx, line in enumerate(lines):
            if prefix:
                line_str = f"{prefix}{line}" if idx == 0 else line
                line_x = margin_x + indent + (0.0 if idx == 0 else prefix_w)
            else:
                line_str = line
                line_x = margin_x + indent
            draw_text_line(
                line_str,
                font=font,
                size=size,
                x=line_x,
                dy=dy,
                color=color,
                centered=centered,
            )

    is_centered = template in ("classic", "elegant")
    draw_wrapped(
        resume.full_name.strip() or "Candidate Name",
        font="F2",
        size=16.5 if template == "compact" else 18.5,
        dy=20.0,
        color=accent_rgb,
        centered=is_centered,
    )
    if resume.headline.strip():
        draw_wrapped(
            resume.headline.strip(),
            font="F1",
            size=body_size + 0.5,
            dy=14.0,
            color=(0.28, 0.33, 0.41),
            centered=is_centered,
        )
    contacts = _contact_parts(resume)
    if contacts:
        draw_wrapped(
            "  |  ".join(contacts),
            size=9.2,
            dy=13.0,
            color=(0.28, 0.33, 0.41),
            centered=is_centered,
        )

    if template in ("professional", "technology"):
        r, g, b = accent_rgb
        pages[0].append(
            f"1.5 w {r:.2f} {g:.2f} {b:.2f} RG {margin_x:.1f} {y + 4:.1f} m {page_w - margin_x:.1f} {y + 4:.1f} l S".encode("ascii")
        )
        y -= 4.0

    def pdf_summary() -> None:
        if resume.summary.strip():
            draw_heading("Professional Summary")
            draw_wrapped(resume.summary.strip())

    def pdf_skills() -> None:
        if resume.skills:
            draw_heading("Technical Skills" if template == "technology" else "Skills")
            draw_wrapped(", ".join(s.strip() for s in resume.skills if s.strip()))

    def pdf_experience() -> None:
        if resume.experience:
            draw_heading("Work Experience")
            for exp in resume.experience:
                title_parts = [p.strip() for p in [exp.role, exp.company] if p and p.strip()]
                header_line = " — ".join(title_parts) if title_parts else ""
                if exp.duration.strip():
                    header_line = f"{header_line} ({exp.duration.strip()})" if header_line else exp.duration.strip()
                if header_line:
                    draw_wrapped(header_line, font="F2")
                for bullet in exp.bullets:
                    draw_wrapped(bullet, indent=10.0, prefix="- ")

    def pdf_projects() -> None:
        if resume.projects:
            draw_heading("Projects")
            for proj in resume.projects:
                header_line = proj.name.strip()
                if proj.technologies.strip():
                    header_line = f"{header_line}  |  {proj.technologies.strip()}" if header_line else proj.technologies.strip()
                if header_line:
                    draw_wrapped(header_line, font="F2")
                for bullet in proj.bullets:
                    draw_wrapped(bullet, indent=10.0, prefix="- ")

    def pdf_education() -> None:
        if resume.education:
            draw_heading("Education")
            for edu in resume.education:
                parts = [p.strip() for p in [edu.degree, edu.institution, edu.year] if p and p.strip()]
                if parts:
                    draw_wrapped(" — ".join(parts))

    def pdf_certifications() -> None:
        if resume.certifications:
            draw_heading("Certifications")
            for cert in resume.certifications:
                draw_wrapped(cert, indent=10.0, prefix="- ")

    pdf_summary()
    if template == "student-fresher":
        pdf_education()
        pdf_skills()
        pdf_projects()
        pdf_experience()
    elif template == "technology":
        pdf_skills()
        pdf_projects()
        pdf_experience()
        pdf_education()
    else:
        pdf_skills()
        pdf_experience()
        pdf_projects()
        pdf_education()
    pdf_certifications()

    return _assemble_pdf(pages, page_w, page_h)
