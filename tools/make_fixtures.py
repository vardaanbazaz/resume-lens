"""Write the synthetic PDF fixtures used by the TypeScript app's tests. Fake data only.

Run from the repository root:

    uv run --project reference/python python tools/make_fixtures.py

Outputs go to app/tests/fixtures/. Three fixtures reuse the frozen Python reference factory
(reference/python/tests/pdf_factory.py); two are new:

* positional_gaps.pdf: every word (and every letter of a letter-spaced heading) is drawn with its
  own drawString call, so the content streams contain NO space characters. Word boundaries exist
  only as horizontal gaps, like many LaTeX-produced PDFs.
* aligned.pdf: each job has an organisation line (bold, left) with a right-aligned location, then a
  role line (italic, left) with right-aligned dates. A small generated raster sits top right.
  The contact line mixes in glyphs from a font embedded under the name "FontAwesome" (reportlab's
  bundled Vera font with its PostScript name renamed), so the extracted text carries stray '#'
  and '§' characters from an icon-like font.

All personal details are invented (example.com, 555-01xx numbers).
"""

from __future__ import annotations

import io
import os
import sys
from pathlib import Path

import reportlab
from PIL import Image
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "reference" / "python" / "tests"))

import pdf_factory  # noqa: E402  (path set up above)

OUT = ROOT / "app" / "tests" / "fixtures"
WIDTH, HEIGHT = LETTER
REG, BOLD, ITALIC = "Helvetica", "Helvetica-Bold", "Helvetica-Oblique"
MARGIN = 54

ICON_FONT = "FontAwesome"
_icon = TTFont(ICON_FONT, os.path.join(os.path.dirname(reportlab.__file__), "fonts", "Vera.ttf"))
# Rename the embedded PostScript name so the PDF's BaseFont reads "<subset>+FontAwesome",
# which is what icon fonts look like in real resumes.
_icon.face.name = b"FontAwesome"
pdfmetrics.registerFont(_icon)


def _canvas(buf: io.BytesIO) -> canvas.Canvas:
    # pageCompression=0 keeps the content streams readable so the "no spaces" property can be
    # checked by eye (and by the generator below).
    c = canvas.Canvas(buf, pagesize=LETTER, pageCompression=0)
    c.setTitle("Synthetic test resume")
    return c


# --------------------------------------------------------------------------------------------
# positional_gaps.pdf
# --------------------------------------------------------------------------------------------

# Word gap as a fraction of the font size. Varies line to line like justified LaTeX text.
GAP_FACTORS = (0.33, 0.30, 0.38, 0.42, 0.35)


def _words_separately(c: canvas.Canvas, x: float, y: float, text: str, font: str, size: float,
                      gap_factor: float) -> None:
    for word in text.split(" "):
        c.setFont(font, size)
        c.drawString(x, y, word)
        x += pdfmetrics.stringWidth(word, font, size) + gap_factor * size


def _letter_spaced(c: canvas.Canvas, x: float, y: float, text: str, font: str,
                   size: float) -> None:
    """Draw each letter on its own: 0.5 x size between letters, 1.6 x size between words."""
    c.setFont(font, size)
    for wi, word in enumerate(text.split(" ")):
        if wi:
            x += 1.1 * size
        for ch in word:
            c.drawString(x, y, ch)
            x += pdfmetrics.stringWidth(ch, font, size) + 0.5 * size


def positional_gaps_pdf() -> bytes:
    buf = io.BytesIO()
    c = _canvas(buf)
    y = HEIGHT - 60
    lines: list[tuple[str, str, float]] = [
        ("Sam Placeholder", BOLD, 18),
        ("sam.placeholder@example.com 555-0142 example.com/sam", REG, 10),
    ]
    for i, (text, font, size) in enumerate(lines):
        _words_separately(c, MARGIN, y, text, font, size, GAP_FACTORS[i % len(GAP_FACTORS)])
        y -= size + 8

    y -= 6
    _letter_spaced(c, MARGIN, y, "WORK EXPERIENCE", BOLD, 12)
    y -= 20
    body = [
        ("Backend Developer at Example Freight Company", BOLD, 10.5),
        ("Designed a routing service for imaginary parcels across three regions", REG, 10),
        ("Reduced nightly batch time from four hours to forty minutes", REG, 10),
    ]
    for i, (text, font, size) in enumerate(body):
        _words_separately(c, MARGIN, y, text, font, size, GAP_FACTORS[(i + 2) % 5])
        y -= size + 5

    y -= 6
    _words_separately(c, MARGIN, y, "EDUCATION", BOLD, 12, 0.3)
    y -= 20
    for i, (text, font, size) in enumerate([
        ("Bachelor of Science in Computer Engineering", BOLD, 10.5),
        ("Example Polytechnic University 2016 2020", REG, 10),
    ]):
        _words_separately(c, MARGIN, y, text, font, size, GAP_FACTORS[(i + 1) % 5])
        y -= size + 5

    y -= 6
    _words_separately(c, MARGIN, y, "SKILLS", BOLD, 12, 0.3)
    y -= 20
    _words_separately(c, MARGIN, y, "TypeScript Python PostgreSQL Docker", REG, 10, 0.36)
    y -= 15
    # Font changes inside and between words, still with no space glyphs:
    # "Java" (bold) + "Script" (regular) abut with zero gap and must read as one word;
    # the following words alternate fonts with a 0.3 x size gap and must stay separate;
    # "by" + bold "40%" sit 0.22 x size apart (TeX's tightest justified space).
    x = MARGIN
    for text, font, gap in [("Java", BOLD, 0.0), ("Script", REG, 0.3), ("and", ITALIC, 0.3),
                            ("Rust", REG, 0.3), ("daily", ITALIC, 0.22), ("by", REG, 0.22),
                            ("40%", BOLD, 0.0)]:
        c.setFont(font, 10)
        c.drawString(x, y, text)
        x += pdfmetrics.stringWidth(text, font, 10) + gap * 10
    c.showPage()
    c.save()
    data = buf.getvalue()
    # Sanity check: no text-showing operator in the content stream contains a space.
    for chunk in data.split(b"Tj")[:-1]:
        shown = chunk[chunk.rfind(b"(") + 1:]
        assert b" " not in shown.rstrip(b") "), shown
    return data


# --------------------------------------------------------------------------------------------
# aligned.pdf
# --------------------------------------------------------------------------------------------


def _gradient_image() -> Image.Image:
    img = Image.new("RGB", (32, 32))
    img.putdata([(x * 8, y * 8, 128) for y in range(32) for x in range(32)])
    return img


def _contact_line(c: canvas.Canvas, x: float, y: float) -> None:
    """Icon glyph (in the FontAwesome-named font), then the text, for each contact item."""
    items = [("#", "+1 555-010-0123"), ("§", "alex.sample@example.com"),
             ("#", "example.com/in/alex-sample")]
    for icon, text in items:
        c.setFont(ICON_FONT, 10)
        c.drawString(x, y, icon)
        x += pdfmetrics.stringWidth(icon, ICON_FONT, 10) + 3
        c.setFont(REG, 10)
        c.drawString(x, y, text)
        x += pdfmetrics.stringWidth(text, REG, 10) + 14


def aligned_pdf() -> bytes:
    buf = io.BytesIO()
    c = _canvas(buf)
    right = WIDTH - MARGIN
    y = HEIGHT - 60

    # A small generated raster in the top-right corner (stands in for a headshot).
    c.drawImage(ImageReader(_gradient_image()), right - 48, y - 30, width=48, height=48)

    c.setFont(BOLD, 20)
    c.drawCentredString(WIDTH / 2, y, "Alex Sample")
    y -= 22
    _contact_line(c, MARGIN + 40, y)
    y -= 26

    def heading(text: str) -> None:
        nonlocal y
        c.setFont(BOLD, 12)
        c.drawString(MARGIN, y, text)
        c.line(MARGIN, y - 3, right, y - 3)
        y -= 18

    def left_right(left: str, left_font: str, right_text: str, right_font: str) -> None:
        nonlocal y
        c.setFont(left_font, 10.5)
        c.drawString(MARGIN, y, left)
        c.setFont(right_font, 10)
        c.drawRightString(right, y, right_text)
        y -= 14

    def bullet(text: str) -> None:
        nonlocal y
        c.setFont(REG, 10)
        c.drawString(MARGIN + 10, y, "• " + text)
        y -= 13

    heading("EXPERIENCE")
    left_right("Example Robotics Pvt Ltd", BOLD, "Springfield, Example State", REG)
    left_right("Software Engineering Intern", ITALIC, "May 2023 - Aug 2023", ITALIC)
    bullet("Built a telemetry dashboard for simulated warehouse robots.")
    bullet("Cut test-suite time in half by parallelising fixture setup.")
    y -= 4
    left_right("Sample Analytics Labs", BOLD, "Remote", REG)
    left_right("Data Engineer (Contract)", ITALIC, "Jan 2022 - Apr 2023", ITALIC)
    bullet("Maintained nightly ETL jobs for placeholder retail data.")

    y -= 6
    heading("EDUCATION")
    left_right("Example Institute of Technology", BOLD, "2018 - 2022", REG)
    left_right("B.E. in Electronics", ITALIC, "CGPA: 8.1/10", ITALIC)

    y -= 6
    heading("PROJECTS")
    for name, tech, text in [
        ("Parcel Router", "Go, Redis", "Shortest-path routing over a toy city graph."),
        ("Budget Bot", "Python", "Chat bot that categorises fake transactions."),
        ("Pixel Garden", "TypeScript", "Canvas game about growing imaginary plants."),
    ]:
        left_right(name, BOLD, tech, ITALIC)
        bullet(text)

    y -= 6
    heading("SKILLS")
    c.setFont(REG, 10)
    c.drawString(MARGIN, y, "Languages: Go, Python, TypeScript, SQL")
    c.showPage()
    c.save()
    return buf.getvalue()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    fixtures = {
        "single_column.pdf": pdf_factory.single_column_pdf(),
        "two_column.pdf": pdf_factory.two_column_pdf(),
        "table.pdf": pdf_factory.table_pdf(),
        "positional_gaps.pdf": positional_gaps_pdf(),
        "aligned.pdf": aligned_pdf(),
        "encrypted.pdf": pdf_factory.encrypted_pdf("fixture-password"),
        "six_pages.pdf": pdf_factory.multipage_pdf(6),
        "blank.pdf": _blank_pdf(),
    }
    for name, data in fixtures.items():
        (OUT / name).write_bytes(data)
        print(f"wrote {name} ({len(data)} bytes)")


def _blank_pdf() -> bytes:
    """One page with no text at all (exercises the no_text warning)."""
    buf = io.BytesIO()
    c = _canvas(buf)
    c.rect(100, 100, 200, 200)
    c.showPage()
    c.save()
    return buf.getvalue()


if __name__ == "__main__":
    main()
