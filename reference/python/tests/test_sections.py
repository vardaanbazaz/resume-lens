from __future__ import annotations

from resume_lens.parsing import parse_pdf_bytes
from resume_lens.parsing.sections import classify_heading, normalize_heading, split_sections

import pdf_factory
from conftest import make_line


def test_normalize_heading() -> None:
    assert normalize_heading("WORK EXPERIENCE:") == "work experience"
    assert normalize_heading("S K I L L S") == "skills"
    assert normalize_heading("Skills & Tools") == "skills and tools"
    assert normalize_heading("  Professional   Summary ") == "professional summary"


def test_classify_heading_vocabulary() -> None:
    assert classify_heading("Work Experience") == "experience"
    assert classify_heading("INTERNSHIPS") == "experience"
    assert classify_heading("Technical Skills:") == "skills"
    assert classify_heading("Licenses & Certifications") == "certifications"
    assert classify_heading("Positions of Responsibility") == "activities"
    assert classify_heading("Skills in Python and Go") is None  # whole line must match


def test_single_column_sections_in_order(single_pdf: bytes) -> None:
    result = parse_pdf_bytes(single_pdf)
    kinds = [s.kind for s in result.sections]
    assert kinds == [
        "header", "summary", "experience", "education", "skills", "projects", "certifications",
    ]
    assert result.sections[0].title is None
    assert result.sections[2].title == "EXPERIENCE"
    assert "Languages: Python, Go, SQL" in result.sections[4].lines


def test_two_column_sections_are_not_mixed(two_col_pdf: bytes) -> None:
    result = parse_pdf_bytes(two_col_pdf)
    by_kind = {s.kind: s for s in result.sections}
    assert [s.kind for s in result.sections] == ["header", "experience", "skills", "education"]
    exp_text = " ".join(by_kind["experience"].lines)
    assert "Kotlin" not in exp_text and "left column" in exp_text
    assert all("left column" not in ln for ln in by_kind["skills"].lines)


def test_heading_requires_cue_in_styled_document() -> None:
    lines = [
        make_line("Jane Example", size=18, bold=True, top=10),
        make_line("SKILLS", bold=True, top=40),
        make_line("Leadership", top=55),  # vocabulary word, but plain body text here
        make_line("Python, Go", top=70),
    ]
    blocks = split_sections(lines)
    assert [b.kind for b in blocks] == ["header", "skills"]
    assert [ln.text for ln in blocks[1].lines] == ["Leadership", "Python, Go"]


def test_unknown_styled_heading_goes_to_other() -> None:
    lines = [
        make_line("JANE EXAMPLE", size=18, bold=True, top=10),  # never an "other" heading
        make_line("EDUCATION", bold=True, top=40),
        make_line("B.Sc Physics", top=55),
        make_line("VOLUNTEER CORNER", bold=True, top=70),
        make_line("Helped at a fictional shelter", top=85),
    ]
    blocks = split_sections(lines)
    assert [b.kind for b in blocks] == ["header", "education", "other"]
    assert blocks[2].title == "VOLUNTEER CORNER"
    assert blocks[0].lines[0].text == "JANE EXAMPLE"


def test_unstyled_document_accepts_vocabulary_alone() -> None:
    lines = [make_line(t, top=10 + 15 * i) for i, t in enumerate(
        ["Jane Example", "Experience", "Did things", "Education", "B.Sc Physics"]
    )]
    assert [b.kind for b in split_sections(lines)] == ["header", "experience", "education"]


def test_no_headings_warning() -> None:
    data = pdf_factory.plain_pdf([("Just a paragraph of synthetic text.", "Helvetica", 10)])
    codes = [w.code for w in parse_pdf_bytes(data).warnings]
    assert "no_headings" in codes
    assert "name_not_found" in codes
