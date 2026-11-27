"""Synthetic resume PDFs built in memory with reportlab. Fake data only.

All personal details are invented: example.com / example.org domains, a 555-01xx phone number
(reserved for fiction), placeholder profile handles.
"""

from __future__ import annotations

import io

from reportlab.lib import colors
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.pdfencrypt import StandardEncryption
from reportlab.pdfgen import canvas
from reportlab.platypus import Table, TableStyle

FAKE = {
    "name": "Jane Q. Example",
    "email": "jane.example@example.com",
    "phone": "+1 555-010-0199",
    "linkedin": "linkedin.com/in/jane-example-0000",
    "github_uri": "https://github.com/jane-example",
}

WIDTH, HEIGHT = LETTER  # 612 x 792
REG, BOLD = "Helvetica", "Helvetica-Bold"


class _Writer:
    """Tiny top-down text cursor over a reportlab canvas."""

    def __init__(self, c: canvas.Canvas, x: float, y: float) -> None:
        self.c, self.x, self.y = c, x, y

    def line(self, text: str, font: str = REG, size: float = 10, gap: float = 4,
             x: float | None = None) -> None:
        self.c.setFont(font, size)
        self.c.drawString(self.x if x is None else x, self.y, text)
        self.y -= size + gap

    def heading(self, text: str) -> None:
        self.y -= 6
        self.line(text, BOLD, 12, gap=6)

    def right(self, text: str, right_edge: float, size: float = 10) -> None:
        """Right-aligned text on the *previous* baseline (e.g. dates next to a job title)."""
        self.c.setFont(REG, size)
        self.c.drawRightString(right_edge, self.y + size + 4, text)


def _new_canvas(buf: io.BytesIO, **kwargs: object) -> canvas.Canvas:
    c = canvas.Canvas(buf, pagesize=LETTER, **kwargs)  # type: ignore[arg-type]
    c.setTitle("Synthetic test resume")
    return c


def _header(w: _Writer, contact_y_gap: float = 6) -> None:
    w.line(FAKE["name"], BOLD, 20, gap=contact_y_gap)
    w.line(f"{FAKE['email']} | {FAKE['phone']} | {FAKE['linkedin']}", REG, 10)
    w.line("GitHub", REG, 10)
    # GitHub link only exists as a link annotation over the visible word.
    w.c.linkURL(FAKE["github_uri"], (w.x, w.y + 12, w.x + 40, w.y + 24), relative=0)


def single_column_pdf(padding_bytes: int = 0) -> bytes:
    """One-column resume. ``padding_bytes`` adds content-stream comments to grow the file."""
    buf = io.BytesIO()
    c = _new_canvas(buf, pageCompression=0)
    w = _Writer(c, 54, HEIGHT - 60)
    _header(w)

    w.heading("SUMMARY")
    w.line("Backend engineer who builds reliable data services for fictional companies.")

    w.heading("EXPERIENCE")
    w.line("Software Engineer | Example Widgets Inc.", BOLD, 10.5)
    w.right("Jan 2021 - Present", WIDTH - 54)
    w.line("• Built an event pipeline that processed synthetic orders for the demo team")
    w.line("   and cut end-to-end latency by forty percent.")
    w.line("• Reduced cloud spend through right-sizing of test clusters.")
    w.line("Data Analyst Intern, Sample Analytics Ltd", BOLD, 10.5)
    w.right("Jun 2019 – Dec 2020", WIDTH - 54)
    w.line("• Automated weekly reporting for placeholder clients.")

    w.heading("EDUCATION")
    w.line("B.Tech in Computer Science", BOLD, 10.5)
    w.line("Example Institute of Technology")
    w.right("2015 - 2019", WIDTH - 54)
    w.line("CGPA: 8.7/10")

    w.heading("SKILLS")
    w.line("Languages: Python, Go, SQL")
    w.line("Tools: Docker | Git | PostgreSQL (with PostGIS, TimescaleDB)")

    w.heading("PROJECTS")
    w.line("Resume Toolkit", BOLD, 10.5)
    w.right("2022", WIDTH - 54)
    w.line("• Wrote a rule-based parser for synthetic documents.")

    w.heading("CERTIFICATIONS")
    w.line("Example Cloud Practitioner (fictional)")

    c.setFont(REG, 9)
    c.drawCentredString(WIDTH / 2, 20, "1")  # page number in the footer band

    for _ in range(padding_bytes // 1000):
        c.addLiteral("%" + "x" * 998)
    c.showPage()
    c.save()
    return buf.getvalue()


LEFT_X, RIGHT_X = 54, 330


def two_column_pdf() -> bytes:
    """Full-width header, then two columns whose lines share the same baselines."""
    buf = io.BytesIO()
    c = _new_canvas(buf)
    top = _Writer(c, 54, HEIGHT - 60)
    _header(top)
    start_y = top.y - 10

    left = _Writer(c, LEFT_X, start_y)
    left.heading("EXPERIENCE")
    left.line("Platform Engineer | Demo Systems Corp", BOLD, 10)
    left.line("Mar 2020 - Present")
    for text in (
        "• Ran the left column alpha service",
        "• Migrated left column beta jobs",
        "• Mentored left column gamma team",
        "• Wrote left column delta runbooks",
        "• Cut left column epsilon costs",
    ):
        left.line(text)

    right = _Writer(c, RIGHT_X, start_y)
    right.heading("SKILLS")
    for text in (
        "Kotlin, Rust, Terraform",
        "Kafka | Redis | Grafana",
        "Kubernetes, Helm, Argo",
        "Bash, Make, Nix",
    ):
        right.line(text)
    right.heading("EDUCATION")
    right.line("M.Sc Data Science", BOLD, 10)
    right.line("Example State University")
    right.line("2018 - 2020")

    c.showPage()
    c.save()
    return buf.getvalue()


def table_pdf() -> bytes:
    """Single-column resume whose skills are in a ruled table."""
    buf = io.BytesIO()
    c = _new_canvas(buf)
    w = _Writer(c, 54, HEIGHT - 60)
    _header(w)
    w.heading("SKILLS")
    table = Table(
        [["Skill", "Level"], ["Python", "Advanced"], ["SQL", "Intermediate"], ["Go", "Basic"]],
        colWidths=[150, 150],
    )
    table.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.5, colors.black)]))
    _, th = table.wrapOn(c, WIDTH, HEIGHT)
    table.drawOn(c, 54, w.y - th + 10)
    w.y -= th + 10
    w.heading("EXPERIENCE")
    w.line("Support Engineer | Placeholder Labs", BOLD, 10.5)
    w.line("2019 - 2021")
    w.line("• Resolved fictional tickets.")
    c.showPage()
    c.save()
    return buf.getvalue()


def plain_pdf(lines: list[tuple[str, str, float]]) -> bytes:
    """One page with the given (text, font, size) lines, top-down."""
    buf = io.BytesIO()
    c = _new_canvas(buf)
    w = _Writer(c, 54, HEIGHT - 60)
    for text, font, size in lines:
        w.line(text, font, size)
    c.showPage()
    c.save()
    return buf.getvalue()


def multipage_pdf(pages: int) -> bytes:
    buf = io.BytesIO()
    c = _new_canvas(buf)
    for i in range(pages):
        c.setFont(REG, 10)
        c.drawString(54, HEIGHT - 72, f"Synthetic page {i + 1}")
        c.showPage()
    c.save()
    return buf.getvalue()


def encrypted_pdf(user_password: str) -> bytes:
    buf = io.BytesIO()
    c = _new_canvas(buf, encrypt=StandardEncryption(user_password, "owner-secret"))
    c.setFont(REG, 10)
    c.drawString(54, HEIGHT - 72, "Synthetic encrypted resume")
    c.showPage()
    c.save()
    return buf.getvalue()
