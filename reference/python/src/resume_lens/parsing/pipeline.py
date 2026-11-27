"""bytes -> ParsedResume. Everything happens in memory (BytesIO); nothing touches disk."""

from __future__ import annotations

import io
import logging

import pdfplumber

from .errors import (
    EmptyPDFError,
    EncryptedPDFError,
    InvalidPDFError,
    NotAPDFError,
    TooManyPagesError,
)
from .extract import Document, extract_document
from .fields import (
    annotation_contacts,
    contact_text,
    extract_education,
    extract_email,
    extract_experience,
    extract_links,
    extract_name,
    extract_phone,
    extract_projects,
    extract_skills,
)
from .models import PageLayout, ParsedResume, ParseWarning, Section
from .sections import SectionBlock, split_sections

PDF_MAGIC = b"%PDF-"
DEFAULT_MAX_PAGES = 5

# pdfminer can log fragments of PDF objects at DEBUG/INFO/WARNING; keep it quiet.
logging.getLogger("pdfminer").setLevel(logging.ERROR)


def has_pdf_magic(data: bytes) -> bool:
    # The spec allows the header anywhere in the first 1024 bytes; real files start with it.
    return PDF_MAGIC in data[:1024]


def build_document(data: bytes, max_pages: int = DEFAULT_MAX_PAGES) -> Document:
    if not has_pdf_magic(data):
        raise NotAPDFError()
    try:
        # Never pass repair=True: it shells out to ghostscript, which writes temp files.
        pdf = pdfplumber.open(io.BytesIO(data), unicode_norm="NFKC")
    except Exception as exc:
        # pdfplumber wraps pdfminer errors (PdfminerException(PDFPasswordIncorrect())).
        related = [exc, exc.__cause__, exc.__context__, *exc.args]
        name = " ".join(type(x).__name__ for x in related if x is not None)
        if "Password" in name or "Encrypt" in name:
            raise EncryptedPDFError() from None
        raise InvalidPDFError() from None
    with pdf:
        try:
            encrypted = bool(getattr(pdf.doc, "encryption", None))
            page_count = len(pdf.pages)
        except Exception:
            raise InvalidPDFError() from None
        if encrypted:
            raise EncryptedPDFError()
        if page_count == 0:
            raise EmptyPDFError()
        if page_count > max_pages:
            raise TooManyPagesError()
        try:
            return extract_document(pdf)
        except Exception:
            raise InvalidPDFError() from None


def _warnings(
    doc: Document, blocks: list[SectionBlock], result: ParsedResume
) -> list[ParseWarning]:
    out: list[ParseWarning] = []

    def add(code: str, message: str) -> None:
        out.append(ParseWarning(code=code, message=message))

    if doc.word_count == 0:
        add("no_text", "No extractable text; the PDF may be a scanned image.")
        return out
    for p in doc.pages:
        if not p.words:
            add("empty_page", f"Page {p.number} has no extractable text.")
    if not any(b.kind != "header" for b in blocks):
        add("no_headings", "No section headings were recognised.")
    if result.name is None:
        add("name_not_found", "No name was found at the top of the first page.")
    if result.email is None:
        add("email_not_found", "No email address was found.")
    if result.phone is None:
        add("phone_not_found", "No phone number was found.")
    kinds = [b.kind for b in blocks]
    for kind in ("experience", "education", "skills"):
        if kind not in kinds:
            add(f"no_{kind}_section", f"No {kind} section was found.")
    return out


def parse_document(doc: Document) -> ParsedResume:
    lines = doc.lines
    blocks = split_sections(lines)
    full_text = "\n".join(ln.text for ln in lines)
    header_text = contact_text(blocks)
    ann_email, ann_phone = annotation_contacts(doc.hyperlinks)

    result = ParsedResume(
        page_count=len(doc.pages),
        name=extract_name(doc.pages[0] if doc.pages else None),
        email=extract_email(header_text) or extract_email(full_text) or ann_email,
        phone=extract_phone(header_text) or extract_phone(full_text) or ann_phone,
        links=extract_links(full_text, doc.hyperlinks),
        skills=extract_skills(blocks),
        education=extract_education(blocks),
        experience=extract_experience(blocks),
        projects=extract_projects(blocks),
        sections=[
            Section(kind=b.kind, title=b.title, page=b.page, lines=[ln.text for ln in b.lines])
            for b in blocks
        ],
        layout=[
            PageLayout(
                page_number=p.number,
                width=round(p.width, 2),
                height=round(p.height, 2),
                word_count=len(p.words),
                line_count=len(p.lines),
                column_count=p.column_count,
                table_count=len(p.table_bboxes),
                image_count=p.image_count,
                header_zone_line_count=len(p.header_zone_lines),
                footer_zone_line_count=len(p.footer_zone_lines),
            )
            for p in doc.pages
        ],
    )
    result.warnings = _warnings(doc, blocks, result)
    return result


def parse_pdf_bytes(data: bytes, max_pages: int = DEFAULT_MAX_PAGES) -> ParsedResume:
    return parse_document(build_document(data, max_pages=max_pages))
