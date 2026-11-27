"""PDF -> document model, in memory.

Builds words and lines with bounding boxes and font information, works out a reading order that
does not interleave the columns of a two-column page, and records layout signals (column count,
tables, text in the header and footer bands, images) for later phases.

Coordinates are pdfplumber's: points, origin at the top-left of the page, ``top`` grows downward.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from dataclasses import dataclass, field
from statistics import median

import pdfplumber
from pdfplumber.page import Page

# Fraction of the page height treated as the header / footer band. A positional proxy only:
# PDFs have no real header/footer concept, so this flags text an ATS might drop.
HEADER_ZONE_FRACTION = 0.06
FOOTER_ZONE_FRACTION = 0.06

# Gutter search is limited to the middle of the page.
GUTTER_SEARCH_MIN = 0.25
GUTTER_SEARCH_MAX = 0.75

BULLET = "•"
_CID_RE = re.compile(r"\(cid:\d+\)")
_BOLD_RE = re.compile(r"bold|black|heavy|semibold|demibold|extrabold", re.IGNORECASE)
_PAGE_NUMBER_RE = re.compile(r"^(page\s*)?\d{1,3}(\s*(of|/)\s*\d{1,3})?$", re.IGNORECASE)


def _clean_word_text(text: str) -> str:
    """Map unknown glyphs (``(cid:N)``) and private-use characters to a bullet.

    Resume PDFs mostly use these for bullet glyphs from symbol fonts.
    """
    text = _CID_RE.sub(BULLET, text)
    return "".join(BULLET if 0xE000 <= ord(ch) <= 0xF8FF else ch for ch in text)


def is_bold_font(fontname: str) -> bool:
    return bool(_BOLD_RE.search(fontname or ""))


@dataclass(frozen=True)
class Word:
    text: str
    x0: float
    x1: float
    top: float
    bottom: float
    fontname: str
    size: float
    bold: bool

    @property
    def height(self) -> float:
        return max(self.bottom - self.top, 0.1)


@dataclass
class Line:
    words: list[Word]
    page: int  # 1-based
    column: int = 0  # 0 = left/only column, 1 = right column, -1 = spans the page
    in_header_zone: bool = False
    in_footer_zone: bool = False
    in_table: bool = False
    is_page_artifact: bool = False  # e.g. a bare page number in the footer band

    @property
    def text(self) -> str:
        return " ".join(w.text for w in self.words)

    @property
    def segments(self) -> list[str]:
        """Runs of words separated by wide horizontal gaps (tab stops, right-aligned dates)."""
        if not self.words:
            return []
        out: list[list[Word]] = [[self.words[0]]]
        for prev, cur in zip(self.words, self.words[1:], strict=False):
            if cur.x0 - prev.x1 > max(10.0, 1.2 * max(prev.size, cur.size)):
                out.append([cur])
            else:
                out[-1].append(cur)
        return [" ".join(w.text for w in seg) for seg in out]

    @property
    def x0(self) -> float:
        return min(w.x0 for w in self.words)

    @property
    def x1(self) -> float:
        return max(w.x1 for w in self.words)

    @property
    def top(self) -> float:
        return min(w.top for w in self.words)

    @property
    def bottom(self) -> float:
        return max(w.bottom for w in self.words)

    @property
    def size(self) -> float:
        """Character-weighted median font size."""
        sizes: list[float] = []
        for w in self.words:
            sizes.extend([w.size] * max(len(w.text), 1))
        return round(median(sizes), 2)

    @property
    def bold(self) -> bool:
        total = sum(len(w.text) for w in self.words)
        bold = sum(len(w.text) for w in self.words if w.bold)
        return total > 0 and bold / total >= 0.6

    @property
    def fontname(self) -> str:
        counts: dict[str, int] = {}
        for w in self.words:
            counts[w.fontname] = counts.get(w.fontname, 0) + len(w.text)
        return max(counts, key=lambda k: counts[k]) if counts else ""

    @property
    def is_upper(self) -> bool:
        letters = [c for c in self.text if c.isalpha()]
        return len(letters) >= 2 and all(c.isupper() for c in letters)


@dataclass
class PageModel:
    number: int  # 1-based
    width: float
    height: float
    words: list[Word]
    lines: list[Line]  # in reading order
    column_count: int
    gutter_x: float | None
    table_bboxes: list[tuple[float, float, float, float]]
    image_count: int

    @property
    def header_zone_lines(self) -> list[Line]:
        return [ln for ln in self.lines if ln.in_header_zone]

    @property
    def footer_zone_lines(self) -> list[Line]:
        return [ln for ln in self.lines if ln.in_footer_zone]


@dataclass
class Document:
    pages: list[PageModel]
    hyperlinks: list[str] = field(default_factory=list)

    @property
    def lines(self) -> list[Line]:
        """All lines of all pages in reading order, without page artifacts."""
        return [ln for p in self.pages for ln in p.lines if not ln.is_page_artifact]

    @property
    def word_count(self) -> int:
        return sum(len(p.words) for p in self.pages)


# --------------------------------------------------------------------------------------------
# Geometry helpers
# --------------------------------------------------------------------------------------------


def _cluster_rows(words: Iterable[Word]) -> list[list[Word]]:
    """Group words whose vertical extents overlap into rows, top to bottom, sorted by x."""
    rows: list[list[Word]] = []
    ref: tuple[float, float] | None = None
    for w in sorted(words, key=lambda w: (round(w.top, 1), w.x0)):
        if ref is not None:
            overlap = min(ref[1], w.bottom) - max(ref[0], w.top)
            if overlap >= 0.5 * min(ref[1] - ref[0], w.height):
                rows[-1].append(w)
                continue
        rows.append([w])
        ref = (w.top, w.bottom)
    return [sorted(r, key=lambda w: w.x0) for r in rows]


def _runs(row: list[Word]) -> list[tuple[float, float, list[Word]]]:
    """Split a row into runs of words separated by more than a normal word gap."""
    runs: list[tuple[float, float, list[Word]]] = []
    for w in row:
        if runs and w.x0 - runs[-1][1] <= max(6.0, 0.8 * w.size):
            x0, x1, ws = runs[-1]
            runs[-1] = (x0, max(x1, w.x1), [*ws, w])
        else:
            runs.append((w.x0, w.x1, [w]))
    return runs


def find_gutter(words: list[Word], width: float) -> float | None:
    """Find the x position of a vertical gutter between two text columns, or None.

    A position qualifies when few rows have a run of text crossing it, and enough rows
    (and enough words) sit on each side of it. Rows are runs of words; normal word spacing
    counts as crossing, so ordinary single-column prose blocks every candidate.
    """
    if len(words) < 20 or width <= 0:
        return None
    rows = [_runs(r) for r in _cluster_rows(words)]
    n_rows = len(rows)
    if n_rows < 6:
        return None
    total_words = len(words)
    lo, hi = int(width * GUTTER_SEARCH_MIN), int(width * GUTTER_SEARCH_MAX)
    allowed_cross = max(1, int(0.08 * n_rows))
    min_side_rows = max(3, int(0.2 * n_rows))

    valid: list[int] = []
    for x in range(lo, hi + 1):
        cross = left_rows = right_rows = left_words = right_words = 0
        for runs in rows:
            has_left = has_right = False
            for x0, x1, ws in runs:
                if x0 < x < x1:
                    cross += 1
                elif x1 <= x:
                    has_left = True
                    left_words += len(ws)
                else:
                    has_right = True
                    right_words += len(ws)
            left_rows += has_left
            right_rows += has_right
            if cross > allowed_cross:
                break
        if (
            cross <= allowed_cross
            and left_rows >= min_side_rows
            and right_rows >= min_side_rows
            and left_words >= 0.2 * total_words
            and right_words >= 0.2 * total_words
        ):
            valid.append(x)
    if not valid:
        return None

    # Pick the widest contiguous band of valid positions; the gutter is its centre.
    bands: list[tuple[int, int]] = []
    start = prev = valid[0]
    for x in valid[1:]:
        if x != prev + 1:
            bands.append((start, prev))
            start = x
        prev = x
    bands.append((start, prev))
    best = max(bands, key=lambda b: b[1] - b[0])
    if best[1] - best[0] < 4:  # a gutter narrower than ~4pt is just a word gap
        return None
    return (best[0] + best[1]) / 2


def _lines_from_words(words: list[Word], page: int, column: int) -> list[Line]:
    return [Line(words=row, page=page, column=column) for row in _cluster_rows(words)]


def _order_with_gutter(
    words: list[Word], gutter: float, width: float, page: int, barrier_words: set[int]
) -> list[Line]:
    """Reading order for a two-column page.

    Rows that genuinely span the gutter (full-width header, table rows) are barriers. Between
    barriers, the whole left column is emitted before the whole right column.
    """
    out: list[Line] = []
    left: list[Word] = []
    right: list[Word] = []

    def flush() -> None:
        out.extend(_lines_from_words(left, page, 0))
        out.extend(_lines_from_words(right, page, 1))
        left.clear()
        right.clear()

    span_margin = 0.12 * width
    for row in _cluster_rows(words):
        runs = _runs(row)
        is_barrier = any(id(w) in barrier_words for w in row) or any(
            x0 < gutter - span_margin and x1 > gutter + span_margin for x0, x1, _ in runs
        )
        if is_barrier:
            flush()
            out.append(Line(words=row, page=page, column=-1))
            continue
        for x0, x1, ws in runs:
            # A run that slightly crosses the gutter goes to the side holding most of it.
            if (x0 + x1) / 2 < gutter:
                left.extend(ws)
            else:
                right.extend(ws)
    flush()
    return out


def _inside(word: Word, bbox: tuple[float, float, float, float]) -> bool:
    x0, top, x1, bottom = bbox
    cx, cy = (word.x0 + word.x1) / 2, (word.top + word.bottom) / 2
    return x0 <= cx <= x1 and top <= cy <= bottom


# --------------------------------------------------------------------------------------------
# Page / document extraction
# --------------------------------------------------------------------------------------------


def _extract_words(page: Page) -> list[Word]:
    raw = page.extract_words(
        x_tolerance=2,
        y_tolerance=3,
        keep_blank_chars=False,
        use_text_flow=False,
        extra_attrs=["fontname", "size"],
    )
    words: list[Word] = []
    for w in raw:
        if not w.get("upright", True):
            continue  # rotated text (e.g. vertical sidebars) is out of scope for Phase 1
        text = _clean_word_text(w["text"]).strip()
        if not text:
            continue
        fontname = str(w.get("fontname", ""))
        words.append(
            Word(
                text=text,
                x0=float(w["x0"]),
                x1=float(w["x1"]),
                top=float(w["top"]),
                bottom=float(w["bottom"]),
                fontname=fontname,
                size=round(float(w.get("size", 0.0)), 2),
                bold=is_bold_font(fontname),
            )
        )
    return words


def extract_page(page: Page, number: int) -> PageModel:
    width, height = float(page.width), float(page.height)
    words = _extract_words(page)
    try:
        tables = [tuple(float(v) for v in t.bbox) for t in page.find_tables()]
    except Exception:  # table finder failure must not break parsing
        tables = []

    table_words = {id(w) for w in words if any(_inside(w, b) for b in tables)}  # type: ignore[arg-type]
    gutter = find_gutter([w for w in words if id(w) not in table_words], width)

    if gutter is None:
        lines = _lines_from_words(words, number, 0)
    else:
        lines = _order_with_gutter(words, gutter, width, number, table_words)

    header_bottom = height * HEADER_ZONE_FRACTION
    footer_top = height * (1 - FOOTER_ZONE_FRACTION)
    for ln in lines:
        ln.in_header_zone = ln.bottom <= header_bottom
        ln.in_footer_zone = ln.top >= footer_top
        ln.in_table = any(id(w) in table_words for w in ln.words)
        if (ln.in_header_zone or ln.in_footer_zone) and _PAGE_NUMBER_RE.match(ln.text.strip()):
            ln.is_page_artifact = True

    return PageModel(
        number=number,
        width=width,
        height=height,
        words=words,
        lines=lines,
        column_count=2 if gutter is not None else 1,
        gutter_x=gutter,
        table_bboxes=tables,  # type: ignore[arg-type]
        image_count=len(page.images),
    )


def extract_document(pdf: pdfplumber.PDF) -> Document:
    """Build the document model from an already opened (in-memory) pdfplumber PDF."""
    pages: list[PageModel] = []
    links: list[str] = []
    for i, page in enumerate(pdf.pages, start=1):
        pages.append(extract_page(page, i))
        for link in page.hyperlinks:
            uri = link.get("uri")
            if isinstance(uri, str) and uri and uri not in links:
                links.append(uri)
        page.close()  # drop cached objects page by page to keep memory flat
    return Document(pages=pages, hyperlinks=links)
