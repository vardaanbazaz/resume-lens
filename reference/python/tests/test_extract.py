from __future__ import annotations

import io

import pdfplumber

from resume_lens.parsing.extract import Document, extract_document, is_bold_font

from pdf_factory import FAKE, LEFT_X, RIGHT_X


def _doc(data: bytes) -> Document:
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        return extract_document(pdf)


def test_words_carry_font_size_and_bold(single_pdf: bytes) -> None:
    page = _doc(single_pdf).pages[0]
    first = page.words[0]
    assert first.text == "Jane"
    assert first.size == 20
    assert first.bold is True
    assert first.fontname.endswith("Helvetica-Bold")
    body = next(w for w in page.words if w.text == "Backend")
    assert body.size == 10 and body.bold is False
    assert 0 <= first.x0 < first.x1 <= page.width and 0 <= first.top < first.bottom


def test_is_bold_font_variants() -> None:
    assert is_bold_font("ABCDEF+Calibri-Bold")
    assert is_bold_font("Roboto-SemiBold")
    assert is_bold_font("Arial,Bold")
    assert not is_bold_font("Helvetica")
    assert not is_bold_font("")


def test_single_column_layout_signals(single_pdf: bytes) -> None:
    doc = _doc(single_pdf)
    page = doc.pages[0]
    assert page.column_count == 1
    assert page.gutter_x is None
    assert page.table_bboxes == []
    # The bare page number in the footer band is recorded but kept out of the text.
    assert len(page.footer_zone_lines) == 1
    assert page.footer_zone_lines[0].is_page_artifact
    assert "1" not in [ln.text for ln in doc.lines]


def test_right_aligned_dates_do_not_create_columns(single_pdf: bytes) -> None:
    page = _doc(single_pdf).pages[0]
    line = next(ln for ln in page.lines if ln.text.startswith("Software Engineer"))
    assert line.text.endswith("Jan 2021 - Present")
    assert line.segments == ["Software Engineer | Example Widgets Inc.", "Jan 2021 - Present"]


def test_two_column_detected(two_col_pdf: bytes) -> None:
    page = _doc(two_col_pdf).pages[0]
    assert page.column_count == 2
    assert page.gutter_x is not None
    assert LEFT_X < page.gutter_x < RIGHT_X


def test_two_column_reading_order_does_not_interleave(two_col_pdf: bytes) -> None:
    lines = _doc(two_col_pdf).pages[0].lines
    texts = [ln.text for ln in lines]
    columns = [ln.column for ln in lines]

    # The full-width contact row spans the gutter and acts as a barrier.
    contact = next(i for i, t in enumerate(texts) if FAKE["email"] in t)
    assert columns[contact] == -1

    # Header first, then the whole left column, then the whole right column.
    exp, skills = texts.index("EXPERIENCE"), texts.index("SKILLS")
    assert texts[0] == FAKE["name"] and contact < exp < skills
    assert all(c == 0 for c in columns[exp:skills])
    assert all(c == 1 for c in columns[skills:])
    assert texts[skills - 1] == "\u2022 Cut left column epsilon costs"

    # No line mixes words from both columns, although they share baselines.
    assert not any("left column" in t and ("Kotlin" in t or "Kafka" in t) for t in texts)


def test_table_detected_and_marked(table_pdf: bytes) -> None:
    page = _doc(table_pdf).pages[0]
    assert len(page.table_bboxes) == 1
    assert page.column_count == 1  # table cells must not look like a second column
    table_lines = [ln.text for ln in page.lines if ln.in_table]
    assert "Python Advanced" in table_lines
    assert not any(ln.in_table for ln in page.lines if ln.text == "EXPERIENCE")


def test_hyperlink_annotations_collected(single_pdf: bytes) -> None:
    assert FAKE["github_uri"] in _doc(single_pdf).hyperlinks
