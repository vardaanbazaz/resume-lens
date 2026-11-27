"""Split the ordered lines of a document into sections.

A line is a heading when its whole normalised text is in the heading vocabulary and it carries a
typographic cue (bold, larger than body text, uppercase, trailing colon). Plain-text PDFs with no
styling at all accept vocabulary matches alone. Short, strongly styled lines outside the
vocabulary become ``other`` sections. Content before the first heading is the ``header``.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from statistics import median

from .extract import Line
from .models import SectionKind

HEADING_VOCABULARY: dict[SectionKind, tuple[str, ...]] = {
    "summary": (
        "summary", "professional summary", "career summary", "profile", "professional profile",
        "objective", "career objective", "about", "about me", "overview",
    ),
    "experience": (
        "experience", "work experience", "professional experience", "employment",
        "employment history", "work history", "career history", "internships", "internship",
        "internship experience", "relevant experience", "industry experience",
    ),
    "education": (
        "education", "academic background", "academics", "educational background",
        "educational qualifications", "academic qualifications", "education and training",
    ),
    "skills": (
        "skills", "technical skills", "key skills", "core skills", "core competencies",
        "competencies", "technologies", "tech stack", "tools", "skills and tools",
        "tools and technologies", "skills and interests", "technical proficiency",
    ),
    "projects": (
        "projects", "personal projects", "academic projects", "key projects", "selected projects",
        "side projects", "project experience",
    ),
    "certifications": (
        "certifications", "certification", "certificates", "licenses and certifications",
        "courses", "certifications and courses", "courses and certifications", "training",
    ),
    "achievements": (
        "achievements", "awards", "honors", "honours", "accomplishments",
        "awards and achievements", "honors and awards", "awards and honors",
    ),
    "publications": ("publications", "research", "research experience", "papers"),
    "activities": (
        "activities", "extracurricular activities", "extra curricular activities",
        "extracurriculars", "leadership", "leadership experience", "volunteering",
        "volunteer experience", "positions of responsibility", "community involvement",
    ),
    "languages": ("languages", "language skills"),
    "interests": ("interests", "hobbies", "hobbies and interests"),
    "references": ("references",),
}

_LOOKUP: dict[str, SectionKind] = {
    phrase: kind for kind, phrases in HEADING_VOCABULARY.items() for phrase in phrases
}

MAX_HEADING_WORDS = 5


def normalize_heading(text: str) -> str:
    """Lowercase, undo letter-spacing ("S K I L L S"), drop punctuation, '&' -> 'and'."""
    t = text.strip()
    tokens = t.split()
    if len(tokens) >= 3 and all(len(tok) == 1 for tok in tokens):
        t = "".join(tokens)  # "S K I L L S" -> "SKILLS" (multi-word letter-spacing is lost)
    t = re.sub(r"\s{2,}", " ", t)
    t = t.lower().replace("&", " and ")
    t = re.sub(r"[^a-z0-9 ]+", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def classify_heading(text: str) -> SectionKind | None:
    return _LOOKUP.get(normalize_heading(text))


@dataclass
class SectionBlock:
    kind: SectionKind
    title: str | None
    page: int
    lines: list[Line] = field(default_factory=list)


@dataclass
class Typography:
    body_size: float
    styled: bool  # does the document use any bold or size variation at all?


def body_typography(lines: list[Line]) -> Typography:
    if not lines:
        return Typography(body_size=0.0, styled=False)
    sizes: list[float] = []
    for ln in lines:
        sizes.extend([ln.size] * max(len(ln.text), 1))
    body = median(sizes)
    styled = any(ln.bold for ln in lines) or any(abs(ln.size - body) >= 1.0 for ln in lines)
    return Typography(body_size=body, styled=styled)


def _has_cue(line: Line, typo: Typography) -> bool:
    text = line.text.strip()
    return (
        line.bold
        or line.size >= typo.body_size + 1.0
        or line.is_upper
        or text.endswith(":")
    )


def heading_kind(line: Line, typo: Typography) -> tuple[SectionKind, str] | None:
    """Return (kind, title) if the line is a section heading, else None."""
    text = line.text.strip()
    words = text.split()
    letter_spaced = all(len(w) == 1 for w in words)
    if not words or (len(words) > MAX_HEADING_WORDS and not letter_spaced):
        return None
    if line.in_table:
        return None
    title = text.rstrip(":").strip()

    kind = classify_heading(text)
    if kind is not None and (_has_cue(line, typo) or not typo.styled):
        return kind, title

    # Unknown heading: short, no digits / contact characters, strongly styled.
    if len(words) <= 4 and not re.search(r"[\d@/|•,]", text):
        larger = line.size >= typo.body_size + 1.0
        much_larger = line.size >= typo.body_size + 2.0
        if (line.is_upper and (line.bold or larger)) or (line.bold and much_larger):
            return "other", title
    return None


def split_sections(lines: list[Line]) -> list[SectionBlock]:
    typo = body_typography(lines)
    sections: list[SectionBlock] = []
    current: SectionBlock | None = None
    seen_known = False
    for line in lines:
        found = heading_kind(line, typo)
        # Unknown-heading detection only starts after a known heading, so the name line at
        # the top (large, bold, often uppercase) is never mistaken for a section.
        if found is not None and found[0] == "other" and not seen_known:
            found = None
        if found is not None:
            seen_known = seen_known or found[0] != "other"
            current = SectionBlock(kind=found[0], title=found[1], page=line.page)
            sections.append(current)
            continue
        if current is None:
            current = SectionBlock(kind="header", title=None, page=line.page)
            sections.append(current)
        current.lines.append(line)
    return sections
