"""Field extractors. Each returns None / empty rather than guessing."""

from __future__ import annotations

import re
from collections.abc import Iterable

from .extract import BULLET, Line, PageModel
from .models import EducationEntry, ExperienceEntry, Links, ProjectEntry
from .sections import SectionBlock, classify_heading

# --------------------------------------------------------------------------------------------
# Name
# --------------------------------------------------------------------------------------------

_NAME_TOKEN_RE = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ.'\-]*$")
NAME_ZONE_FRACTION = 0.25  # the name must sit in the top quarter of page 1


def looks_like_name(text: str) -> bool:
    tokens = text.split()
    if not 2 <= len(tokens) <= 5 or len(text) > 60:
        return False
    if classify_heading(text) is not None:
        return False
    return all(_NAME_TOKEN_RE.match(t) for t in tokens)


def extract_name(page: PageModel | None) -> str | None:
    """Largest-font line in the top zone of page 1, if it looks like a person's name.

    When every candidate has the same size, the top-most line is used.
    """
    if page is None:
        return None
    zone = [
        ln for ln in page.lines
        if ln.top <= page.height * NAME_ZONE_FRACTION and not ln.is_page_artifact
    ]
    if not zone:
        return None
    top_size = max(ln.size for ln in zone)
    candidates = sorted((ln for ln in zone if ln.size == top_size), key=lambda ln: ln.top)
    text = candidates[0].text.strip()
    if looks_like_name(text):
        return text
    first_segment = candidates[0].segments[0].strip()  # "Jane Doe   |   jane@x" layouts
    return first_segment if looks_like_name(first_segment) else None


# --------------------------------------------------------------------------------------------
# Contact: email, phone, links
# --------------------------------------------------------------------------------------------

EMAIL_RE = re.compile(r"(?<![\w.+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![\w-])")
# Spaces/tabs only (not \s): a number must not merge with digits on the next line.
_PHONE_CANDIDATE_RE = re.compile(r"(?<![\w])\+?\(?\d[\d \t().\-]{7,}\d(?![\w])")
_YEARISH_RE = re.compile(r"^(19|20)\d{2}$")


def extract_email(text: str) -> str | None:
    m = EMAIL_RE.search(text)
    return m.group(0).rstrip(".") if m else None


def _valid_phone(candidate: str) -> bool:
    digits = re.sub(r"\D", "", candidate)
    if not 10 <= len(digits) <= 15:
        return False
    groups = re.findall(r"\d+", candidate)
    # Reject date-range shapes like "2019 - 2023 2024" or "01.2020 - 12.2022".
    if all(_YEARISH_RE.match(g) or len(g) <= 2 for g in groups) and any(
        _YEARISH_RE.match(g) for g in groups
    ):
        return False
    return not re.search(r"\d\.\d{1,2}\s*/\s*\d", candidate)  # GPA "9.1/10"


def extract_phone(text: str) -> str | None:
    for m in _PHONE_CANDIDATE_RE.finditer(text):
        cand = m.group(0).strip().rstrip(".-")
        if _valid_phone(cand):
            return re.sub(r"\s+", " ", cand)
    return None


_URL_RE = re.compile(
    r"(?:https?://|www\.)[^\s,;|<>\"')]+"
    r"|(?<![\w@.])(?:[a-z]{2,3}\.)?(?:linkedin\.com|github\.com|gitlab\.com|kaggle\.com|"
    r"leetcode\.com|behance\.net|dribbble\.com|medium\.com|stackoverflow\.com)/[^\s,;|<>\"')]+",
    re.IGNORECASE,
)


def _clean_url(url: str) -> str:
    return url.strip().rstrip(".,;:)]}")


def extract_links(text: str, hyperlinks: Iterable[str] = ()) -> Links:
    """Links from visible text and from PDF link annotations (mailto:/tel: are skipped)."""
    found: list[str] = []
    for url in [m.group(0) for m in _URL_RE.finditer(text)] + list(hyperlinks):
        url = _clean_url(url)
        if not url or url.lower().startswith(("mailto:", "tel:")):
            continue
        key = re.sub(r"^(https?://)?(www\.)?", "", url.lower()).rstrip("/")
        if key and all(re.sub(r"^(https?://)?(www\.)?", "", f.lower()).rstrip("/") != key
                       for f in found):
            found.append(url)
    links = Links()
    for url in found:
        low = url.lower()
        if "linkedin.com/" in low and links.linkedin is None:
            links.linkedin = url
        elif "github.com/" in low and links.github is None:
            links.github = url
        else:
            links.other.append(url)
    return links


def annotation_contacts(hyperlinks: Iterable[str]) -> tuple[str | None, str | None]:
    """Email / phone from ``mailto:`` and ``tel:`` annotations (fallback only)."""
    email = phone = None
    for uri in hyperlinks:
        low = uri.lower()
        if low.startswith("mailto:") and email is None:
            email = extract_email(uri[7:].split("?")[0])
        elif low.startswith("tel:") and phone is None:
            phone = extract_phone(uri[4:])
    return email, phone


# --------------------------------------------------------------------------------------------
# Skills
# --------------------------------------------------------------------------------------------

_BULLET_CHARS = "•●▪‣◦○■□➢►▸✓✔·*–-"
_LEADING_BULLET_RE = re.compile(rf"^\s*[{re.escape(_BULLET_CHARS)}]+\s+|^\s*[•●▪‣◦○■□➢►▸✓✔·]\s*")
_SKILL_SEPARATORS = {",", "|", ";", "•", "●", "▪", "◦", "·", "\n"}


def strip_bullet(text: str) -> tuple[bool, str]:
    m = _LEADING_BULLET_RE.match(text)
    if not m:
        return False, text.strip()
    return True, text[m.end():].strip()


def split_skill_items(text: str) -> list[str]:
    """Split on commas, pipes, semicolons, bullets and newlines, not inside parentheses."""
    items: list[str] = []
    buf: list[str] = []
    depth = 0
    for ch in text:
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth = max(depth - 1, 0)
        if depth == 0 and ch in _SKILL_SEPARATORS:
            items.append("".join(buf))
            buf = []
        else:
            buf.append(ch)
    items.append("".join(buf))
    return [i.strip(" \t.-–*") for i in items if i.strip(" \t.-–*")]


# Table headers and proficiency labels that appear next to skills but are not skills.
_NOT_SKILLS = {
    "skill", "skills", "level", "proficiency", "rating", "experience", "years",
    "beginner", "basic", "elementary", "intermediate", "advanced", "expert", "proficient",
    "fluent", "native", "familiar",
}


def extract_skills(blocks: list[SectionBlock]) -> list[str]:
    skills: list[str] = []
    seen: set[str] = set()
    for block in blocks:
        if block.kind != "skills":
            continue
        for line in block.lines:
            for segment in line.segments:
                _, segment = strip_bullet(segment)
                # "Languages: Python, Go" -> drop the category label before the colon.
                if ":" in segment:
                    label, rest = segment.split(":", 1)
                    if len(label.split()) <= 4 and rest.strip():
                        segment = rest
                    elif not rest.strip():
                        continue  # a bare label line such as "Frameworks:"
                for item in split_skill_items(segment):
                    if len(item) > 40 or len(item.split()) > 5:
                        continue  # sentences are not skills
                    if item.lower() in _NOT_SKILLS:
                        continue
                    key = item.lower()
                    if key not in seen:
                        seen.add(key)
                        skills.append(item)
    return skills


# --------------------------------------------------------------------------------------------
# Dates
# --------------------------------------------------------------------------------------------

_MONTH = (
    r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|"
    r"sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?"
)
_DATE = rf"(?:{_MONTH}\s*,?\s*(?:19|20)\d{{2}}|\d{{1,2}}\s*/\s*(?:19|20)\d{{2}}|(?:19|20)\d{{2}})"
_END = rf"(?:{_DATE}|present|current|now|ongoing|till\s+date|to\s+date)"
DATE_RANGE_RE = re.compile(
    rf"(?P<start>{_DATE})\s*(?:-|–|—|to|until)\s*(?P<end>{_END})", re.IGNORECASE
)
YEAR_RE = re.compile(r"(?<!\d)(?:19|20)\d{2}(?!\d)")


def find_date_range(text: str) -> tuple[str, str, re.Match[str]] | None:
    m = DATE_RANGE_RE.search(text)
    if not m:
        return None
    norm = lambda s: re.sub(r"\s+", " ", s).strip()  # noqa: E731
    return norm(m.group("start")), norm(m.group("end")), m


# --------------------------------------------------------------------------------------------
# Education
# --------------------------------------------------------------------------------------------

_DEGREE_RE = re.compile(
    r"\b(?:b\.?\s?tech|m\.?\s?tech|b\.?\s?e\b|m\.?\s?e\b|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|"
    r"b\.?\s?a\b|m\.?\s?a\b|b\.?\s?s\b|m\.?\s?s\b|bba|mba|bca|mca|ph\.?\s?d|"
    r"bachelor(?:'s)?|master(?:'s)?|doctorate|diploma|associate(?:'s)? degree|"
    r"higher secondary|senior secondary|secondary school|high school|class\s+(?:x|xii|10|12)\b|"
    r"(?:10|12)th\b|hsc\b|ssc\b|a-levels?|gcse)",
    re.IGNORECASE,
)
_INSTITUTION_RE = re.compile(
    r"\b(?:university|college|institute|school|academy|polytechnic|iit|nit|iiit|bits)\b",
    re.IGNORECASE,
)
_SCORE_RE = re.compile(
    r"(?:c?gpa|grade|percentage|score)\s*[:\-]?\s*\d+(?:\.\d+)?\s*(?:/\s*\d+(?:\.\d+)?|%)?"
    r"|\d+(?:\.\d+)?\s*/\s*(?:4|5|10)(?:\.0)?\b(?:\s*c?gpa)?"
    r"|\d{2}(?:\.\d+)?\s*%",
    re.IGNORECASE,
)


_LONE_DATE_RE = re.compile(rf"^(?:{_DATE}|present|current)$", re.IGNORECASE)


def _parts(line: Line) -> list[str]:
    """Split a header line into parts on wide gaps and | , – — " - " " at ".

    Date ranges are removed first so "Jan 2020 - Present" is not split apart; lone dates are
    dropped.
    """
    parts: list[str] = []
    for seg in line.segments:
        seg = DATE_RANGE_RE.sub(" ", seg)
        for p in re.split(r"\s*[|,–—]\s*|\s+-\s+|\s+at\s+", seg):
            p = p.strip(" ()")
            if p and not _LONE_DATE_RE.match(p):
                parts.append(p)
    return parts


def extract_education(blocks: list[SectionBlock]) -> list[EducationEntry]:
    entries: list[EducationEntry] = []
    cur: EducationEntry | None = None
    for block in blocks:
        if block.kind != "education":
            continue
        for line in block.lines:
            _, text = strip_bullet(line.text)
            if not text:
                continue
            degree = institution = None
            dr = find_date_range(text)
            years = YEAR_RE.findall(text)
            score_m = _SCORE_RE.search(text)
            for part in _parts(line):
                part_clean = _SCORE_RE.sub("", part).strip(" ,()-:")
                if not part_clean or YEAR_RE.fullmatch(part_clean):
                    continue
                if degree is None and _DEGREE_RE.search(part_clean):
                    degree = part_clean
                elif institution is None and _INSTITUTION_RE.search(part_clean):
                    institution = part_clean
            starts_new = cur is None or (degree and cur.degree) or (
                institution and cur.institution
            )
            if starts_new and (degree or institution):
                cur = EducationEntry()
                entries.append(cur)
            if cur is None:
                continue
            cur.degree = cur.degree or degree
            cur.institution = cur.institution or institution
            if dr and cur.start_year is None:
                cur.start_year, cur.end_year = dr[0], dr[1]
            elif years and cur.end_year is None and cur.start_year is None:
                cur.end_year = years[-1]
            if score_m and cur.score is None:
                cur.score = score_m.group(0).strip()
    return entries


# --------------------------------------------------------------------------------------------
# Experience / projects
# --------------------------------------------------------------------------------------------

# Legal-form suffixes are strong evidence of an organisation; sector words are weak evidence
# ("Software Engineer" contains "software" but is a title).
_ORG_STRONG_RE = re.compile(
    r"\b(?:inc|ltd|llc|llp|corp|corporation|company|co|gmbh|pvt|private limited|limited|plc|"
    r"university|college|institute|foundation|bank)\b\.?",
    re.IGNORECASE,
)
_ORG_WEAK_RE = re.compile(
    r"\b(?:technologies|technology|solutions|labs?|systems|software|group|consulting|services|"
    r"studios?|ventures|analytics)\b",
    re.IGNORECASE,
)
_TITLE_HINT_RE = re.compile(
    r"\b(?:engineer|developer|intern|internship|manager|analyst|lead|designer|scientist|"
    r"consultant|architect|associate|director|head|specialist|researcher|assistant|"
    r"administrator|officer|coordinator|programmer|founder|co-founder|trainee|fellow|"
    r"technician|executive|sde|swe)\b",
    re.IGNORECASE,
)


def _is_title(part: str) -> bool:
    return bool(_TITLE_HINT_RE.search(part)) and not _ORG_STRONG_RE.search(part)


def _is_org(part: str) -> bool:
    if _ORG_STRONG_RE.search(part):
        return True
    return bool(_ORG_WEAK_RE.search(part)) and not _TITLE_HINT_RE.search(part)


def _assign_title_org(parts: list[str]) -> tuple[str | None, str | None]:
    title = org = None
    rest: list[str] = []
    for p in parts:
        if title is None and _is_title(p):
            title = p
        elif org is None and _is_org(p):
            org = p
        else:
            rest.append(p)
    # Positional fallback ("Title, Org" convention) only for the slots still empty.
    for p in rest[:2]:
        if title is None:
            title = p
        elif org is None:
            org = p
    return title, org


def _build_entries(lines: list[Line], with_org: bool) -> list[ExperienceEntry]:
    entries: list[ExperienceEntry] = []
    header_lines: list[Line] = []
    bullets: list[str] = []
    date: tuple[str, str] | None = None

    def flush() -> None:
        nonlocal header_lines, bullets, date
        if not header_lines and not bullets:
            return
        parts: list[str] = []
        for hl in header_lines[:3]:
            parts.extend(_parts(hl))
        extra = [hl.text for hl in header_lines[3:]]
        if with_org:
            title, org = _assign_title_org(parts)
        else:
            title, org = (parts[0] if parts else None), None
        entries.append(
            ExperienceEntry(
                title=title,
                organization=org,
                start=date[0] if date else None,
                end=date[1] if date else None,
                bullets=extra + bullets,
            )
        )
        header_lines, bullets, date = [], [], None

    for line in lines:
        is_bullet, text = strip_bullet(line.text)
        if not text:
            continue
        dr = find_date_range(text)
        if is_bullet:
            bullets.append(text)
            continue
        new_header = (bool(bullets) and (line.bold or dr is not None)) or (
            dr is not None and date is not None
        )
        if new_header:
            flush()
        if bullets and not new_header:
            bullets[-1] = f"{bullets[-1]} {text}"  # wrapped continuation of the last bullet
            continue
        header_lines.append(line)
        if dr and date is None:
            date = (dr[0], dr[1])
    flush()
    return entries


def extract_experience(blocks: list[SectionBlock]) -> list[ExperienceEntry]:
    out: list[ExperienceEntry] = []
    for block in blocks:
        if block.kind == "experience":
            out.extend(_build_entries(block.lines, with_org=True))
    return out


def extract_projects(blocks: list[SectionBlock]) -> list[ProjectEntry]:
    out: list[ProjectEntry] = []
    for block in blocks:
        if block.kind == "projects":
            out.extend(
                ProjectEntry(**e.model_dump()) for e in _build_entries(block.lines, with_org=False)
            )
    return out


def contact_text(blocks: list[SectionBlock]) -> str:
    """Text of the header block (first place to look for contact details)."""
    return "\n".join(ln.text for b in blocks if b.kind == "header" for ln in b.lines)


__all__ = [
    "BULLET",
    "annotation_contacts",
    "contact_text",
    "extract_education",
    "extract_email",
    "extract_experience",
    "extract_links",
    "extract_name",
    "extract_phone",
    "extract_projects",
    "extract_skills",
    "find_date_range",
    "looks_like_name",
    "split_skill_items",
    "strip_bullet",
]
