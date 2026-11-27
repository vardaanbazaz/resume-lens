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

Phase 2B fixtures (field extraction):

* dense.pdf: text runs to within about 24 pt of the top and bottom edges at an even line pitch,
  so no line may be flagged as header or footer.
* word_bullets.pdf: list bullets drawn in Word-style bullet fonts (Symbol and ZapfDingbats).
* links.pdf: the contact line shows only "LinkedIn", "GitHub", "Portfolio" and "Email"; the URLs
  exist only in link annotations. A project line carries its own repository annotation.
* three_projects.pdf: the main real-world layout (bold organisation + right-aligned location,
  italic role + right-aligned dates), three projects with "Title | tech" headers and wrapped
  bullets, education with scores, labelled skills, publications and certifications.
* swapped.pdf: role (bold) + dates on line 1, organisation (italic) + location on line 2, plus
  one entry whose header has no keyword hints at all.

Run with fixture names to write only those files (reportlab embeds timestamps, so rewriting a
committed fixture changes its bytes):

    uv run --project reference/python python tools/make_fixtures.py dense.pdf links.pdf

All personal details are invented (example.com / example.dev, 555-01xx and 12345 0xxxx numbers).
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


# --------------------------------------------------------------------------------------------
# Phase 2B helpers
# --------------------------------------------------------------------------------------------

RIGHT = WIDTH - MARGIN


class _Page:
    """Top-down cursor with the layouts used by the Phase 2B fixtures."""

    def __init__(self, c: canvas.Canvas, y: float, pitch: float = 13.0) -> None:
        self.c, self.y, self.pitch = c, y, pitch

    def text(self, text: str, font: str = REG, size: float = 10, x: float = MARGIN,
             step: float | None = None) -> None:
        self.c.setFont(font, size)
        self.c.drawString(x, self.y, text)
        self.y -= self.pitch if step is None else step

    def centred(self, text: str, font: str, size: float, step: float) -> None:
        self.c.setFont(font, size)
        self.c.drawCentredString(WIDTH / 2, self.y, text)
        self.y -= step

    def heading(self, text: str) -> None:
        self.y -= 4
        self.c.setFont(BOLD, 11.5)
        self.c.drawString(MARGIN, self.y, text)
        self.c.line(MARGIN, self.y - 3, RIGHT, self.y - 3)
        self.y -= self.pitch + 3

    def left_right(self, left: str, left_font: str, right: str, right_font: str,
                   size: float = 10.5) -> None:
        self.c.setFont(left_font, size)
        self.c.drawString(MARGIN, self.y, left)
        self.c.setFont(right_font, 10)
        self.c.drawRightString(RIGHT, self.y, right)
        self.y -= self.pitch

    def runs(self, parts: list[tuple[str, str]], right: str | None = None,
             right_font: str = ITALIC, size: float = 10.5) -> None:
        """Several font runs on one baseline (e.g. bold title + regular " | tech")."""
        x = MARGIN
        for text, font in parts:
            self.c.setFont(font, size)
            self.c.drawString(x, self.y, text)
            x += pdfmetrics.stringWidth(text, font, size)
        if right is not None:
            self.c.setFont(right_font, 10)
            self.c.drawRightString(RIGHT, self.y, right)
        self.y -= self.pitch

    def bullet(self, *lines: str, marker: tuple[str, str] = ("•", REG)) -> None:
        """A bullet whose text wraps onto further lines, aligned with the text (hanging)."""
        glyph, font = marker
        self.c.setFont(font, 10)
        self.c.drawString(MARGIN + 6, self.y, glyph)
        for i, text in enumerate(lines):
            self.c.setFont(REG, 10)
            self.c.drawString(MARGIN + 18, self.y, text)
            self.y -= self.pitch if i == len(lines) - 1 else self.pitch - 1


def dense_pdf() -> bytes:
    """Content from ~24 pt below the top edge to ~24 pt above the bottom edge."""
    buf = io.BytesIO()
    c = _canvas(buf)
    p = _Page(c, HEIGHT - 38, pitch=12.6)
    p.centred("Riley Placeholder", BOLD, 16, step=16)
    p.centred("riley.placeholder@example.com | +1 555-010-0177 | example.dev/riley", REG, 9.5,
              step=13)
    p.heading("EXPERIENCE")
    jobs = [("Example Freight Co", "Springfield", "Platform Engineer", "Jan 2022 - Present"),
            ("Sample Grocers Ltd", "Shelbyville", "Software Engineer", "Mar 2019 - Dec 2021"),
            ("Demo Analytics Labs", "Remote", "Data Analyst", "Jun 2017 - Feb 2019")]
    for org, loc, role, dates in jobs:
        p.left_right(org, BOLD, loc, REG)
        p.left_right(role, ITALIC, dates, ITALIC)
        for i in range(5):
            p.bullet(f"Delivered imaginary improvement number {i + 1} for the {org} demo team.")
    p.heading("PROJECTS")
    for name in ("Toy Compiler", "Fake Weather Station", "Sandbox Chess Engine"):
        p.runs([(name, BOLD), (" | TypeScript, Rust", REG)])
        p.bullet("Built a placeholder system purely for fixture purposes.")
        p.bullet("Measured made-up numbers with invented benchmarks.")
    p.heading("EDUCATION")
    p.left_right("Example State University", BOLD, "2013 - 2017", REG)
    p.left_right("B.S. in Computer Science", ITALIC, "GPA: 3.6/4.0", ITALIC)
    p.heading("SKILLS")
    while p.y > 50:
        p.text("Tools: Git, Docker, Make, Bash, Terraform, Grafana, Postgres, Redis")
    p.text("Languages: Go, Rust, TypeScript, Python, SQL")
    p.text("Frameworks: React, Express, Django, Flask")
    assert p.y + p.pitch <= 36, p.y  # the last baseline sits about 24-36 pt above the bottom
    c.showPage()
    c.save()
    return buf.getvalue()


def word_bullets_pdf() -> bytes:
    """Bullets drawn in Symbol (Word's default) and ZapfDingbats, separated from the text."""
    buf = io.BytesIO()
    c = _canvas(buf)
    p = _Page(c, HEIGHT - 60)
    p.centred("Casey Example", BOLD, 18, step=20)
    p.centred("casey.example@example.com | +1 555-010-0155", REG, 10, step=20)
    p.heading("EXPERIENCE")
    p.left_right("Placeholder Logistics Inc", BOLD, "Example City", REG)
    p.left_right("Operations Analyst", ITALIC, "Feb 2020 - Present", ITALIC)
    symbol_bullet = ("\u2022", "Symbol")
    p.bullet("Reconciled fictional shipping manifests every week.", marker=symbol_bullet)
    p.bullet("Automated a pretend report with a spreadsheet macro.", marker=symbol_bullet)
    p.heading("SKILLS")
    zapf_bullet = ("l", "ZapfDingbats")  # 'l' is the filled circle in ZapfDingbats
    p.bullet("Excel, SQL, Tableau", marker=zapf_bullet)
    p.bullet("Process mapping", marker=zapf_bullet)
    c.showPage()
    c.save()
    return buf.getvalue()


LINKS = {
    "LinkedIn": "https://www.linkedin.com/in/morgan-sample-000",
    "GitHub": "https://github.com/morgan-sample",
    "Portfolio": "https://morgan-sample.example.dev/",
    "Email": "mailto:morgan.sample@example.com",
}


def links_pdf() -> bytes:
    buf = io.BytesIO()
    c = _canvas(buf)
    p = _Page(c, HEIGHT - 60)
    p.centred("Morgan Sample", BOLD, 18, step=20)
    # Contact line: a phone number as text, then labels whose targets exist only as annotations.
    c.setFont(REG, 10)
    x = MARGIN + 60
    y = p.y
    c.drawString(x, y, "+91 12345 06789")
    x += pdfmetrics.stringWidth("+91 12345 06789", REG, 10) + 16
    for label, url in LINKS.items():
        c.drawString(x, y, label)
        w = pdfmetrics.stringWidth(label, REG, 10)
        c.linkURL(url, (x, y - 2, x + w, y + 9), relative=0, thickness=0)
        x += w + 16
    p.y -= 24
    p.heading("PROJECTS")
    y = p.y
    p.runs([("Sample Tracker", BOLD), (" | Python", REG)])
    c.linkURL("https://github.com/morgan-sample/sample-tracker", (MARGIN, y - 2, MARGIN + 80,
              y + 9), relative=0, thickness=0)
    p.bullet("Tracked imaginary parcels for a demo.")
    # Non-web targets must be ignored.
    c.linkURL("javascript:void(0)", (MARGIN, p.y - 2, MARGIN + 40, p.y + 9), relative=0,
              thickness=0)
    c.linkURL("file:///tmp/fake.txt", (MARGIN + 50, p.y - 2, MARGIN + 90, p.y + 9), relative=0,
              thickness=0)
    p.text("Notes")
    c.showPage()
    c.save()
    return buf.getvalue()


def three_projects_pdf() -> bytes:
    buf = io.BytesIO()
    c = _canvas(buf)
    p = _Page(c, HEIGHT - 54)
    p.centred("Jordan Placeholder", BOLD, 20, step=20)
    p.centred("jordan.placeholder@example.com | +91 12345 06780 | linkedin.com/in/jordan-ph",
              REG, 10, step=16)
    p.heading("SUMMARY")
    p.text("Backend developer who builds imaginary data tools for fictional teams and enjoys")
    p.text("writing tests for synthetic documents.")
    p.heading("EXPERIENCE")
    p.left_right("Example Robotics Pvt Ltd", BOLD, "Pune, India", REG)
    p.left_right("Software Engineering Intern (Internship)", ITALIC, "Jan 2026 \u2013 Jun 2026",
                 ITALIC)
    p.bullet("Built a telemetry service for simulated robots that streamed sensor data to a",
             "dashboard used by the demo team.")
    p.bullet("Cut test time in half.")
    p.left_right("Example Defence Research Lab (EDRL)", BOLD, "Bengaluru, India", REG)
    p.left_right("Research Intern", ITALIC, "05/2025 - 07/2025", ITALIC)
    p.bullet("Prototyped a fake signal classifier.")
    p.heading("PROJECTS")
    p.runs([("Parcel Router", BOLD), (" | Go, Redis, Docker", REG)], right="Mar 2025")
    p.bullet("Shortest-path routing over a toy city graph with caching of popular routes and",
             "a small benchmark suite.")
    p.runs([("Budget Bot", BOLD), (" | Python, SQLite", REG)])
    p.bullet("Chat bot that categorises fake transactions.")
    p.bullet("Exports monthly summaries as CSV files for an imaginary accountant who prefers",
             "spreadsheets.")
    p.runs([("Pixel Garden", BOLD), (" | TypeScript, Dexie.js (IndexedDB), React", REG)])
    p.bullet("Canvas game about growing imaginary plants.")
    p.heading("EDUCATION")
    p.left_right("Example Institute of Technology", BOLD, "2022 \u2013 2026", REG)
    p.left_right("Bachelor of Technology in Computer Science", ITALIC, "CGPA 7.57 / 10", ITALIC)
    p.bullet("Coursework: Data Structures, Operating Systems, Databases")
    p.left_right("Sample Senior Secondary School", BOLD, "2020 \u2013 2022", REG)
    p.left_right("Class XII", ITALIC, "Percentage: 91.4%", ITALIC)
    p.left_right("Example Online University", BOLD, "2025 \u2013 2026", REG)
    p.left_right("Diploma in Data Science", ITALIC, "Completed July 2026", ITALIC)
    p.heading("SKILLS")
    p.runs([("Languages:", BOLD), (" Go, Python, TypeScript, SQL", REG)], size=10)
    p.runs([("Frameworks:", BOLD), (" React, Dexie.js (IndexedDB), FastAPI, Express,", REG)],
           size=10)
    p.text("Django")
    p.runs([("Tools:", BOLD), (" Git, Docker, Linux", REG)], size=10)
    p.heading("PUBLICATIONS")
    p.text("Placeholder Methods for Synthetic Resumes, Example Workshop, 2025")
    p.heading("CERTIFICATIONS")
    p.text("Example Cloud Practitioner (fictional), Aug 2024")
    p.text("Imaginary Data Engineering Certificate")
    c.showPage()
    c.save()
    return buf.getvalue()


def swapped_pdf() -> bytes:
    buf = io.BytesIO()
    c = _canvas(buf)
    p = _Page(c, HEIGHT - 60)
    p.centred("Taylor Sample", BOLD, 18, step=20)
    p.centred("taylor.sample@example.com | +1 (555) 010-0166", REG, 10, step=20)
    p.heading("EXPERIENCE")
    p.left_right("Backend Developer", BOLD, "Aug 2023 - Present", REG)
    p.left_right("Example Systems Pvt Ltd", ITALIC, "Hyderabad, India", ITALIC)
    p.bullet("Built fake payment reconciliation jobs that matched invented ledger entries across",
             "three imaginary banks every night.")
    p.left_right("Data Analyst", BOLD, "2021 - 2023", REG)
    p.left_right("Sample University", ITALIC, "Example City", ITALIC)
    p.bullet("Analysed invented survey responses and presented the made-up findings to a panel of",
             "pretend stakeholders.")
    p.left_right("Night Owl", BOLD, "2019 - 2021", REG)
    p.left_right("Moonlight Collective", ITALIC, "Remote", ITALIC)
    p.bullet("Organised imaginary late-night study sessions for a fictional community of about forty",
             "members.")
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
        "dense.pdf": dense_pdf(),
        "word_bullets.pdf": word_bullets_pdf(),
        "links.pdf": links_pdf(),
        "three_projects.pdf": three_projects_pdf(),
        "swapped.pdf": swapped_pdf(),
    }
    wanted = set(sys.argv[1:])
    unknown = wanted - fixtures.keys()
    if unknown:
        raise SystemExit(f"unknown fixture(s): {', '.join(sorted(unknown))}")
    for name, data in fixtures.items():
        if wanted and name not in wanted:
            continue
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
