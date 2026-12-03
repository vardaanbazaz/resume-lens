"""Seeded synthetic resume generator for the "gen" eval group. Fake data only.

Run from the repository root (reportlab lives in the reference project's environment):

    uv run --project reference/python python tools/gen_resumes.py --seed 1 --per-family 12 --out eval/generated

Deterministic: the same --seed gives byte-identical PDFs and identical gold.json / meta.json
(case i of family F uses random.Random(f"{seed}/{F}/{i}"); the PDF carries fixed metadata and a
fixed creation date). Writes, per case, resume.pdf, gold.json (same schema and semantics as
eval/corpus: an omitted key is not scored, null / [] means the parser output must be empty) and
meta.json with {split, family, axes}.

eval/generated/ is gitignored: this generator is the committed artifact, not the PDFs. The
dev/test split is FAMILIES[...]["split"]; it is documented and frozen in eval/generated_split.md.

All personal data is invented: syllable-built names, example.com e-mail addresses, 555-01xx phone
numbers, invented companies and schools. Only reportlab is used as a PDF producer.
"""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path
from random import Random

from reportlab.lib.pagesizes import LETTER
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

W, H = LETTER  # 612 x 792
MARGIN = 54
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

# ---------------------------------------------------------------------------------------------
# Families. "split" is frozen in eval/generated_split.md. Structural axes (columns, heading,
# rule, entry, name) are fixed per family; the rest of the axes vary per case.
# ---------------------------------------------------------------------------------------------
FAMILIES: dict[str, dict[str, str]] = {
    "classic": dict(split="dev", columns="single", heading="bold_caps", rule="drawn",
                    entry="right_date", name="top_left"),
    "smallcaps": dict(split="dev", columns="single", heading="small_caps", rule="none",
                      entry="plain_lines", name="top_left"),
    "letterspaced": dict(split="dev", columns="single", heading="letter_spaced", rule="text",
                         entry="stacked", name="top_centred"),
    "twocolumn": dict(split="dev", columns="two_column", heading="plain_bold", rule="none",
                      entry="right_date", name="top_left"),
    "bigplain": dict(split="dev", columns="single", heading="larger_plain", rule="none",
                     entry="stacked", name="top_centred"),
    "sidebar": dict(split="test", columns="sidebar", heading="bold_caps", rule="drawn",
                    entry="right_date", name="sidebar"),
    "table": dict(split="test", columns="single", heading="band", rule="none",
                  entry="table_rows", name="header_band"),
    "centred": dict(split="test", columns="single", heading="centred_caps", rule="drawn_double",
                    entry="stacked_centred", name="top_centred"),
}
STRUCTURAL = ("columns", "heading", "rule", "entry", "name")

# ---------------------------------------------------------------------------------------------
# Invented data pools
# ---------------------------------------------------------------------------------------------
GIVEN_A = ["Mer", "Tal", "Ren", "Kes", "Dov", "Lio", "Nev", "Isa", "Cor", "Bel", "Oli", "Sav",
           "Wil", "Yar", "Zel", "Han", "Pel", "Vir"]
GIVEN_B = ["a", "ia", "en", "ik", "o", "ys", "an", "is", "ona", "ira"]
SUR_A = ["Quill", "Marrow", "Fenn", "Harrow", "Tarn", "Bram", "Wick", "Orlo", "Dunmere", "Ashby",
         "Kell", "Pryor", "Loom", "Stroud"]
SUR_B = ["by", "ham", "well", "ford", "ridge", "wood", "stone", "ley", "croft", "worth"]
CO_A = ["Vantor", "Kelmar", "Orrin", "Tessaly", "Brimlock", "Quillon", "Halvern", "Mirabel",
        "Dovetail", "Fernlock", "Gantry", "Hollin", "Ironvale", "Juniper Row", "Kestrel Point",
        "Lumen Ash"]
CO_B = ["Systems", "Labs", "Analytics", "Works", "Software", "Networks", "Logistics", "Robotics",
        "Cloud", "Studio"]
PLACES = ["Marrowfield", "Ashgrove", "Lakemont", "Northvale", "Eastbrook", "Kingsmere",
          "Redhollow", "Stonebridge"]
TITLES = ["Software Engineer", "Data Analyst", "Backend Developer", "Support Engineer",
          "QA Engineer", "DevOps Engineer", "Product Analyst", "Systems Administrator",
          "Research Assistant", "Frontend Developer", "Data Engineer", "Technical Writer",
          "Platform Engineer", "Build Engineer"]
FIELDS = ["Computer Science", "Information Systems", "Data Science", "Electronics",
          "Mathematics", "Statistics"]
SKILLS = {
    "Languages": ["Python", "Go", "SQL", "TypeScript", "Java", "Rust", "Bash", "C++"],
    "Frameworks": ["React", "FastAPI", "Django", "Express", "Spring Boot", "Flask"],
    "Platforms": ["Git", "Docker", "Linux", "Kubernetes", "PostgreSQL", "Redis", "Terraform"],
}
PROJECTS = ["Parcel Ledger", "Tidepool", "Lantern Notes", "Orbit Planner", "Quartz Reader",
            "Moss Tracker", "Ember Chat", "Pebble Router"]
CERTS = ["Cloud Practitioner Certificate", "Secure Coding Workshop", "Agile Delivery Course",
         "Data Engineering Specialisation", "Incident Response Training", "SQL Performance Course"]
THINGS = ["dashboard", "deployment tool", "data pipeline", "alerting service", "test harness"]
BULLETS = [
    "Reduced report generation time by {n}% by rewriting slow queries",
    "Built a {t} used by {k} internal teams",
    "Migrated {k} services to containers with no downtime",
    "Wrote automated tests that raised coverage from {a}% to {b}%",
    "Mentored {k} new engineers during onboarding",
    "Cut monthly cloud costs by {n}% through right-sizing",
    "Led weekly reviews of incident reports and follow-up actions",
    "Documented the release process and trained {k} teammates",
    "Designed a REST API handling {k}k requests per day",
    "Automated nightly backups and restore checks",
    "Resolved {k}0+ customer tickets per month with a {n}% satisfaction rating",
    "Shipped a {t} that removed {k} hours of manual work each week",
]
SUMMARIES = [
    "Software engineer with {y} years of experience building reliable backend services and "
    "internal tools. Comfortable owning a project from design through deployment.",
    "Analyst with {y} years of experience turning messy data into dashboards that teams use. "
    "Enjoys clear documentation and small, well-tested changes.",
    "Developer with {y} years of experience in support and delivery roles, focused on "
    "dependable systems and good communication.",
]

# Heading wording. "in" phrases are in the parser's HEADING_VOCABULARY; "out" phrases are not
# (checked when the generator was written; they measure vocabulary coverage).
HEADINGS = {
    "summary": (["Summary", "Professional Summary", "Profile", "Objective"],
                ["Who I Am", "In Brief"]),
    "experience": (["Experience", "Work Experience", "Employment History", "Work History",
                    "Professional Experience"],
                   ["Where I Have Worked", "Roles Held", "Career Highlights"]),
    "education": (["Education", "Academic Background", "Education and Training"],
                  ["Schooling", "Academic Journey", "Studies"]),
    "skills": (["Skills", "Technical Skills", "Core Competencies", "Technologies"],
               ["What I Know", "Toolbox", "Capabilities"]),
    "projects": (["Projects", "Personal Projects", "Selected Projects", "Side Projects"],
                 ["Things I Have Built", "Portfolio Pieces", "Builds"]),
    "certifications": (["Certifications", "Courses", "Training"],
                       ["Credentials", "Badges Earned"]),
}
KINDS = ["summary", "experience", "projects", "education", "skills", "certifications"]


class Overflow(Exception):
    """Content does not fit; the case is regenerated with fewer entries or bullets."""


# ---------------------------------------------------------------------------------------------
# Fonts
# ---------------------------------------------------------------------------------------------
BODY_FONTS = {
    "helvetica": ("Helvetica", "Helvetica-Bold", "Helvetica-Oblique"),
    "times": ("Times-Roman", "Times-Bold", "Times-Italic"),
}
SYMBOL_FONT = "GenDejaVu"
_symbols_ok = False


def register_fonts() -> None:
    """DejaVu Sans carries the small black square. Without it that glyph is not offered."""
    global _symbols_ok
    for p in ("/usr/share/fonts/dejavu-sans-fonts/DejaVuSans.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        if Path(p).exists():
            pdfmetrics.registerFont(TTFont(SYMBOL_FONT, p))
            _symbols_ok = True
            return


# ---------------------------------------------------------------------------------------------
# Content and gold
# ---------------------------------------------------------------------------------------------
def fmt_date(y: int, m: int, style: str) -> str:
    return {"mon_year": f"{MONTHS[m - 1]} {y}", "slash": f"{m:02d}/{y}",
            "iso": f"{y}-{m:02d}", "year": f"{y}"}[style]


def gold_date(y: int, m: int, style: str) -> str:
    return f"{y}" if style == "year" else f"{y}-{m:02d}"


def months_back(y: int, m: int, n: int) -> tuple[int, int]:
    t = y * 12 + (m - 1) - n
    return t // 12, t % 12 + 1


def make_content(rng: Random, fam: dict[str, str], shrink: int) -> dict:
    """Draw every random choice (same draw order whatever `shrink` is), then cap the counts."""
    cap_entries, cap_bullets = max(2, 4 - shrink), max(1, 4 - shrink)
    narrow = fam["columns"] != "single"
    date_style = rng.choice(["mon_year", "slash", "iso", "year"])
    present_word = rng.choice(["Present", "Current", "Ongoing"])
    glyphs = ["•", "-", "–", "none"] + (["▪"] if _symbols_ok else [])
    glyph = rng.choice(glyphs)
    if glyph == "none" and narrow:  # wrapped lines would be indistinguishable from bullets
        glyph = "•"
    syn = rng.choice(["in_vocab", "in_vocab", "mixed", "out_vocab"])
    order_mode = rng.choice(["standard", "shuffled"])
    icons = rng.random() < 0.4
    contact_sep = rng.choice([" | ", "  •  "])
    body_font = rng.choice(["helvetica", "times"])
    density = rng.choice(["compact", "normal", "airy"])
    skills_layout = rng.choice(["labelled", "plain"])
    no_bullet_case = rng.random() < 0.4

    given = rng.choice(GIVEN_A) + rng.choice(GIVEN_B)
    surname = rng.choice(SUR_A) + rng.choice(SUR_B)
    handle = f"{given}-{surname}".lower() + f"-{rng.randint(10, 99)}"
    email = f"{given}.{surname}{rng.randint(10, 99)}@example.com".lower()
    phone_style = rng.choice(["plus", "paren"])
    last2 = rng.randint(10, 99)
    phone = f"+1 555-010-01{last2}" if phone_style == "plus" else f"(555) 010-01{last2}"
    gold_phone = f"+155501001{last2}" if phone_style == "plus" else f"555010 01{last2}".replace(" ", "")
    links = [("linkedin", f"linkedin.com/in/{handle}")]
    if rng.random() < 0.75:
        links.append(("github", f"github.com/{handle}"))

    present = [k for k in KINDS if k == "experience" or rng.random() < 0.7]
    if "education" not in present and rng.random() < 0.7:
        present.append("education")
    kinds = [k for k in KINDS if k in present]
    order = list(kinds)
    if order_mode == "shuffled":
        rng.shuffle(order)
    heads = {}
    for k in KINDS:
        use_out = {"in_vocab": False, "out_vocab": True, "mixed": rng.random() < 0.5}[syn]
        heads[k] = rng.choice(HEADINGS[k][1 if use_out else 0])

    n_exp = min(rng.randint(2, 4), cap_entries)
    cur_y, cur_m = 2026, rng.randint(1, 6)
    current = rng.random() < 0.7
    experience = []
    for i in range(n_exp):
        title = rng.choice(TITLES)
        if rng.random() < 0.3:
            title = rng.choice(["Senior ", "Junior "]) + title
        org = f"{rng.choice(CO_A)} {rng.choice(CO_B)}"
        sy, sm = months_back(cur_y, cur_m, rng.randint(10, 40))
        n_b = rng.randint(0, 4) if no_bullet_case else rng.randint(1, 4)
        bullets = [rng.choice(BULLETS).format(n=rng.randint(12, 70), k=rng.randint(2, 9),
                                              t=rng.choice(THINGS), a=rng.randint(40, 60),
                                              b=rng.randint(75, 95)) for _ in range(n_b)]
        if glyph == "none":
            bullets = [b for b in bullets if len(b) <= 66]  # must stay on one line
        bullets = bullets[:cap_bullets]
        is_cur = i == 0 and current
        experience.append(dict(title=title, org=org, start=(sy, sm),
                               end=None if is_cur else (cur_y, cur_m), bullets=bullets))
        cur_y, cur_m = months_back(sy, sm, rng.randint(1, 4))

    education = []
    grad = rng.randint(2014, 2024)
    for i in range(rng.randint(1, 2)):
        master = i == 0 and rng.random() < 0.4
        degree = ("Master of Science" if master else
                  rng.choice(["Bachelor of Science", "Bachelor of Arts"]))
        education.append(dict(
            inst=rng.choice([f"{rng.choice(PLACES)} University", f"University of {rng.choice(PLACES)}",
                             f"{rng.choice(PLACES)} Institute of Technology"]),
            degree=degree, field=rng.choice(FIELDS),
            start=grad - (2 if master else 4), end=grad))
        grad -= 4
    education = education[:cap_entries]
    education.sort(key=lambda e: -e["end"])
    inst_used: set[str] = set()
    for e in education:  # distinct institutions keep entries unambiguous
        while e["inst"] in inst_used:
            e["inst"] = f"{rng.choice(PLACES)} Polytechnic"
        inst_used.add(e["inst"])

    pool = {k: rng.sample(v, rng.randint(2, len(v))) for k, v in SKILLS.items()}
    skills_all = [s for v in pool.values() for s in v]
    projects = []
    for name in rng.sample(PROJECTS, min(rng.randint(1, 3), cap_entries)):
        techs = rng.sample(skills_all, rng.randint(2, 3))
        projects.append(dict(title=name, techs=techs, bullets=[
            rng.choice(BULLETS).format(n=rng.randint(12, 70), k=rng.randint(2, 9),
                                       t=rng.choice(THINGS), a=rng.randint(40, 60),
                                       b=rng.randint(75, 95))
            for _ in range(rng.randint(1, min(2, cap_bullets)))]))
    if glyph == "none":
        for p in projects:
            p["bullets"] = [b for b in p["bullets"] if len(b) <= 66] or ["Built and shipped a first version"]
    summary = rng.choice(SUMMARIES).format(y=rng.randint(2, 9))
    certs = rng.sample(CERTS, rng.randint(2, 3))

    content = dict(
        given=given, surname=surname, email=email, phone=phone, links=links, order=order,
        kinds=kinds, heads=heads, experience=experience, education=education, skills=pool,
        projects=projects, summary=summary, certs=certs, glyph=glyph, date_style=date_style,
        present_word=present_word, icons=icons, contact_sep=contact_sep,
        body_font=body_font, density=density, skills_layout=skills_layout, syn=syn,
        order_mode=order_mode, no_bullet_case=no_bullet_case,
    )
    content["gold_phone"] = gold_phone
    return content


def build_gold(c: dict) -> dict:
    ds = c["date_style"]
    exp = []
    for e in c["experience"]:
        exp.append(dict(title=e["title"], organization=e["org"],
                        start=gold_date(*e["start"], ds),
                        end="present" if e["end"] is None else gold_date(*e["end"], ds),
                        bulletCount=len(e["bullets"])))
    edu = [dict(institution=e["inst"], degree=e["degree"], field=e["field"],
                start=str(e["start"]), end=str(e["end"])) for e in c["education"]]
    skills = [s for v in c["skills"].values() for s in v] if "skills" in c["kinds"] else []
    return dict(
        name=f"{c['given']} {c['surname']}", email=c["email"], phone=c["gold_phone"],
        links=[dict(kind=k) for k, _ in c["links"]],
        skills=skills,
        experience=exp if "experience" in c["kinds"] else [],
        projects=([dict(title=p["title"], technologies=p["techs"], bulletCount=len(p["bullets"]))
                   for p in c["projects"]] if "projects" in c["kinds"] else []),
        education=edu if "education" in c["kinds"] else [],
        sectionKinds=list(c["kinds"]),
    )


# ---------------------------------------------------------------------------------------------
# Layout primitives
# ---------------------------------------------------------------------------------------------
class Flow:
    """A top-down text cursor in one column. `fixed` columns raise Overflow instead of paging."""

    def __init__(self, cv: canvas.Canvas, x: float, w: float, top: float, bottom: float,
                 fixed: bool = False, newpage=None, max_pages: int = 2) -> None:
        self.c, self.x, self.w, self.top, self.bottom = cv, x, w, top, bottom
        self.y, self.fixed, self.newpage, self.max_pages, self.pages = top, fixed, newpage, max_pages, 1

    def ensure(self, h: float) -> None:
        if self.y - h >= self.bottom:
            return
        if self.fixed or self.pages >= self.max_pages:
            raise Overflow
        self.c.showPage()
        self.pages += 1
        if self.newpage:
            self.newpage()
        self.y = self.top


def wrap(text: str, font: str, size: float, width: float) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if cur and stringWidth(trial, font, size) > width:
            lines.append(cur)
            cur = word
        else:
            cur = trial
    return lines + [cur] if cur else lines


class Style:
    def __init__(self, c: dict) -> None:
        self.reg, self.bold, self.ital = BODY_FONTS[c["body_font"]]
        self.size = 10.0
        self.lead = {"compact": 12.0, "normal": 13.2, "airy": 15.0}[c["density"]]
        self.sec_gap = {"compact": 9.0, "normal": 12.0, "airy": 16.0}[c["density"]]
        self.entry_gap = {"compact": 3.0, "normal": 5.0, "airy": 8.0}[c["density"]]


def text_line(f: Flow, s: str, font: str, size: float, st: Style, x: float | None = None,
              lead: float | None = None, right: str | None = None, rfont: str | None = None) -> None:
    lead = lead or st.lead
    f.ensure(lead)
    f.c.setFont(font, size)
    f.c.drawString(f.x if x is None else x, f.y - size, s)
    if right:
        f.c.setFont(rfont or st.reg, size)
        f.c.drawRightString(f.x + f.w, f.y - size, right)
    f.y -= lead


def centred_line(f: Flow, s: str, font: str, size: float, lead: float, ensure: bool = True) -> None:
    if ensure:
        f.ensure(lead)
    f.c.setFont(font, size)
    f.c.drawCentredString(f.x + f.w / 2, f.y - size, s)
    f.y -= lead


def bullets(f: Flow, items: list[str], glyph: str, st: Style) -> None:
    for item in items:
        if glyph == "none":
            text_line(f, item, st.reg, st.size, st)
            continue
        lines = wrap(item, st.reg, st.size, f.w - 24)
        f.ensure(st.lead * len(lines))
        f.c.setFont(SYMBOL_FONT if glyph == "▪" else st.reg, 7 if glyph == "▪" else st.size)
        f.c.drawString(f.x + 8, f.y - st.size, glyph)
        for ln in lines:
            f.c.setFont(st.reg, st.size)
            f.c.drawString(f.x + 20, f.y - st.size, ln)
            f.y -= st.lead


def paragraph(f: Flow, text: str, st: Style) -> None:
    for ln in wrap(text, st.reg, st.size, f.w):
        text_line(f, ln, st.reg, st.size, st)


def small_caps(f: Flow, text: str, x: float, y: float, size: float, font: str) -> None:
    for word in text.split():
        for j, ch in enumerate(word.upper()):
            sz = size if j == 0 else size * 0.78
            f.c.setFont(font, sz)
            f.c.drawString(x, y, ch)
            x += stringWidth(ch, font, sz)
        x += stringWidth(" ", font, size)


def heading(f: Flow, text: str, fam: dict[str, str], st: Style) -> None:
    f.ensure(46)
    f.y -= st.sec_gap
    style, rule, c = fam["heading"], fam["rule"], f.c
    size = {"larger_plain": 14.0, "small_caps": 11.5}.get(style, 11.0)
    base = f.y - size
    if style == "bold_caps":
        c.setFont(st.bold, size)
        c.drawString(f.x, base, text.upper())
    elif style == "centred_caps":
        c.setFont(st.bold, size)
        c.drawCentredString(f.x + f.w / 2, base, text.upper())
    elif style == "plain_bold":
        c.setFont(st.bold, size)
        c.drawString(f.x, base, text)
    elif style == "larger_plain":
        c.setFont(st.reg, size)
        c.drawString(f.x, base, text)
    elif style == "small_caps":
        small_caps(f, text, f.x, base, size, st.reg)
    elif style == "letter_spaced":
        t = c.beginText(f.x, base)
        t.setFont(st.bold, 10)
        t.setCharSpace(2.4)
        t.textOut(text.upper())
        c.drawText(t)
    elif style == "band":
        c.setFillGray(0.86)
        c.rect(f.x, f.y - size - 5, f.w, size + 9, stroke=0, fill=1)
        c.setFillGray(0)
        c.setFont(st.bold, size)
        c.drawString(f.x + 5, base, text.upper())
    f.y -= size + 3
    if rule == "drawn":
        c.setLineWidth(0.7)
        c.line(f.x, f.y - 1, f.x + f.w, f.y - 1)
    elif rule == "drawn_double":
        c.setLineWidth(0.7)
        c.line(f.x, base + size + 3, f.x + f.w, base + size + 3)
        c.line(f.x, f.y - 1, f.x + f.w, f.y - 1)
    elif rule == "text":
        c.setFont(st.reg, 8)
        c.drawString(f.x, f.y - 8, "_" * int(f.w / stringWidth("_", st.reg, 8)))
        f.y -= 6
    f.y -= 6 if style != "band" else 8


# ---------------------------------------------------------------------------------------------
# Entries
# ---------------------------------------------------------------------------------------------
def span(c: dict, start, end, present: str) -> str:
    ds = c["date_style"]
    return f"{fmt_date(*start, ds)} – {present if end is None else fmt_date(*end, ds)}"


def pick_style(f: Flow, fam: dict[str, str], st: Style, left: str, dates: str) -> str:
    """A right-aligned date that would collide with the title falls back to stacked lines."""
    if fam["entry"] == "right_date" and stringWidth(left, st.bold, st.size) \
            + stringWidth(dates, st.reg, st.size) + 14 > f.w:
        return "stacked"
    return fam["entry"]


def entry_header(f: Flow, fam: dict[str, str], st: Style, title: str, org: str, dates: str) -> None:
    style = pick_style(f, fam, st, title, dates)
    if style == "right_date":
        f.ensure(st.lead * 2 + 8)
        text_line(f, title, st.bold, st.size, st, right=dates)
        text_line(f, org, st.ital, st.size, st)
    elif style == "stacked":
        f.ensure(st.lead * 3 + 8)
        text_line(f, title, st.bold, st.size, st)
        text_line(f, org, st.reg, st.size, st)
        text_line(f, dates, st.ital, st.size - 0.5, st)
    elif style == "stacked_centred":
        f.ensure(st.lead * 3 + 8)
        centred_line(f, title, st.bold, st.size, st.lead)
        centred_line(f, org, st.reg, st.size, st.lead)
        centred_line(f, dates, st.ital, st.size - 0.5, st.lead)
    elif style == "plain_lines":
        f.ensure(st.lead + 8)
        text_line(f, f"{title} | {org} | {dates}", st.reg, st.size, st)
    elif style == "table_rows":
        row = st.lead + 6
        f.ensure(row + 8)
        c = f.c
        cols = [f.x, f.x + 98, f.x + 290, f.x + f.w]
        c.setLineWidth(0.5)
        c.rect(f.x, f.y - row, f.w, row, stroke=1, fill=0)
        for cx in cols[1:3]:
            c.line(cx, f.y, cx, f.y - row)
        for cx, s, fn in zip(cols, (dates, title, org), (st.reg, st.bold, st.reg)):
            c.setFont(fn, st.size - 1)
            c.drawString(cx + 4, f.y - st.size - 3, s)
        f.y -= row + 2


def edu_header(f: Flow, fam: dict[str, str], st: Style, e: dict) -> None:
    dates, line = f"{e['start']} – {e['end']}", f"{e['degree']} in {e['field']}"
    style = pick_style(f, fam, st, e["inst"], dates)
    if style == "right_date":
        f.ensure(st.lead * 2 + 8)
        text_line(f, e["inst"], st.bold, st.size, st, right=dates)
        text_line(f, line, st.ital, st.size, st)
    elif style == "stacked":
        f.ensure(st.lead * 3 + 8)
        text_line(f, e["inst"], st.bold, st.size, st)
        text_line(f, line, st.reg, st.size, st)
        text_line(f, dates, st.ital, st.size - 0.5, st)
    elif style == "stacked_centred":
        f.ensure(st.lead * 3 + 8)
        centred_line(f, e["inst"], st.bold, st.size, st.lead)
        centred_line(f, line, st.reg, st.size, st.lead)
        centred_line(f, dates, st.ital, st.size - 0.5, st.lead)
    elif style == "plain_lines":
        f.ensure(st.lead + 8)
        text_line(f, f"{e['inst']} | {line} | {dates}", st.reg, st.size, st)
    elif style == "table_rows":
        row = st.lead + 6
        f.ensure(row + 8)
        c = f.c
        cols = [f.x, f.x + 98, f.x + 290, f.x + f.w]
        c.setLineWidth(0.5)
        c.rect(f.x, f.y - row, f.w, row, stroke=1, fill=0)
        for cx in cols[1:3]:
            c.line(cx, f.y, cx, f.y - row)
        for cx, s, fn in zip(cols, (dates, e["inst"], line), (st.reg, st.bold, st.reg)):
            c.setFont(fn, st.size - 1)
            c.drawString(cx + 4, f.y - st.size - 3, s)
        f.y -= row + 2


def skills_block(f: Flow, c: dict, st: Style) -> None:
    if c["skills_layout"] == "labelled":
        for label, items in c["skills"].items():
            lab = f"{label}: "
            lw = stringWidth(lab, st.bold, st.size)
            lines = wrap(", ".join(items), st.reg, st.size, f.w - lw)
            f.ensure(st.lead * len(lines))
            f.c.setFont(st.bold, st.size)
            f.c.drawString(f.x, f.y - st.size, lab)
            for i, ln in enumerate(lines):
                f.c.setFont(st.reg, st.size)
                f.c.drawString(f.x + lw, f.y - st.size, ln)
                f.y -= st.lead
    else:
        flat = [s for v in c["skills"].values() for s in v]
        for ln in wrap(", ".join(flat), st.reg, st.size, f.w):
            text_line(f, ln, st.reg, st.size, st)


def section(f: Flow, kind: str, c: dict, fam: dict[str, str], st: Style) -> None:
    heading(f, c["heads"][kind], fam, st)
    present = c["present_word"]
    if kind == "summary":
        paragraph(f, c["summary"], st)
    elif kind == "experience":
        for e in c["experience"]:
            entry_header(f, fam, st, e["title"], e["org"], span(c, e["start"], e["end"], present))
            bullets(f, e["bullets"], c["glyph"], st)
            f.y -= st.entry_gap
    elif kind == "education":
        for e in c["education"]:
            edu_header(f, fam, st, e)
            f.y -= st.entry_gap
    elif kind == "skills":
        skills_block(f, c, st)
    elif kind == "projects":
        for p in c["projects"]:
            f.ensure(st.lead * 2 + 6)
            text_line(f, p["title"], st.bold, st.size, st)
            f.c.setFont(st.reg, st.size)  # technologies follow the title on the same line
            f.c.drawString(f.x + stringWidth(p["title"], st.bold, st.size),
                           f.y + st.lead - st.size, " | " + ", ".join(p["techs"]))
            bullets(f, p["bullets"], c["glyph"], st)
            f.y -= st.entry_gap
    elif kind == "certifications":
        if c["glyph"] == "none":
            for x in c["certs"]:
                text_line(f, x, st.reg, st.size, st)
        else:
            bullets(f, c["certs"], c["glyph"], st)


# ---------------------------------------------------------------------------------------------
# Header, per name placement
# ---------------------------------------------------------------------------------------------
ICONS = {"email": ")", "phone": "%", "linkedin": "4", "github": "4"}


def contact_items(c: dict) -> list[tuple[str, str]]:
    items = [("email", c["email"]), ("phone", c["phone"])]
    return items + [(k, t) for k, t in c["links"]]


def draw_contact(cv: canvas.Canvas, c: dict, st: Style, x: float, y: float, w: float,
                 align: str, size: float = 9.5, color_white: bool = False) -> float:
    """Pack the contact items into rows of at most `w`, return the y below the last row."""
    sep = c["contact_sep"]
    rows: list[list[tuple[str, str]]] = [[]]
    used = 0.0
    for kind, text in contact_items(c):
        iw = (stringWidth("  ", st.reg, size) + 9) if c["icons"] else 0
        item_w = iw + stringWidth(text, st.reg, size)
        gap = stringWidth(sep, st.reg, size) if rows[-1] else 0
        if rows[-1] and used + gap + item_w > w:
            rows.append([])
            used, gap = 0.0, 0.0
        rows[-1].append((kind, text))
        used += gap + item_w
    for row in rows:
        total = sum((9 + stringWidth("  ", st.reg, size) if c["icons"] else 0)
                    + stringWidth(t, st.reg, size) for _, t in row)
        total += stringWidth(sep, st.reg, size) * (len(row) - 1)
        cx = x if align == "left" else x + (w - total) / 2
        for i, (kind, text) in enumerate(row):
            if i:
                cv.setFont(st.reg, size)
                cv.drawString(cx, y - size, sep)
                cx += stringWidth(sep, st.reg, size)
            if c["icons"]:
                cv.setFont("ZapfDingbats", size - 1)
                cv.drawString(cx, y - size, ICONS[kind])
                cx += 9 + stringWidth("  ", st.reg, size) * 0.5
            cv.setFont(st.reg, size)
            cv.drawString(cx, y - size, text)
            cx += stringWidth(text, st.reg, size)
        y -= size + 3
    return y


def draw_sidebar_contact(cv: canvas.Canvas, c: dict, st: Style, x: float, y: float) -> float:
    for kind, text in contact_items(c):
        if c["icons"]:
            cv.setFont("ZapfDingbats", 8)
            cv.drawString(x, y - 8.5, ICONS[kind])
        cv.setFont(st.reg, 8.5)
        cv.drawString(x + (11 if c["icons"] else 0), y - 8.5, text)
        y -= 13
    return y


# ---------------------------------------------------------------------------------------------
# Whole-page renderers
# ---------------------------------------------------------------------------------------------
def render(path: Path, c: dict, fam: dict[str, str]) -> int:
    cv = canvas.Canvas(str(path), pagesize=LETTER, invariant=1, pageCompression=0)
    cv.setTitle("Synthetic test resume")
    cv.setAuthor("resume-lens generator")
    cv.setCreator("tools/gen_resumes.py")
    cv.setSubject("synthetic, fake data")
    st = Style(c)
    name = f"{c['given']} {c['surname']}"
    cols = fam["columns"]
    pages = 1
    if cols == "single":
        top = H - MARGIN
        if fam["name"] == "header_band":
            cv.setFillGray(0.18)
            cv.rect(0, H - 96, W, 96, stroke=0, fill=1)
            cv.setFillGray(1)
            cv.setFont(st.bold, 24)
            cv.drawString(MARGIN, H - 46, name)
            cv.setFillGray(1)
            draw_contact(cv, c, st, MARGIN, H - 58, W - 2 * MARGIN, "left")
            cv.setFillGray(0)
            top = H - 96 - 10
        elif fam["name"] == "top_centred":
            cv.setFont(st.reg if fam["heading"] == "larger_plain" else st.bold, 24)
            cv.drawCentredString(W / 2, top - 22, name)
            top = draw_contact(cv, c, st, MARGIN, top - 32, W - 2 * MARGIN, "centre")
        else:
            cv.setFont(st.bold, 22)
            cv.drawString(MARGIN, top - 20, name)
            top = draw_contact(cv, c, st, MARGIN, top - 30, W - 2 * MARGIN, "left")
        f = Flow(cv, MARGIN, W - 2 * MARGIN, top - 4, MARGIN)
        for k in c["order"]:
            section(f, k, c, fam, st)
        pages = f.pages
    elif cols == "two_column":
        cv.setFont(st.bold, 22)
        cv.drawString(MARGIN, H - MARGIN - 20, name)
        top = draw_contact(cv, c, st, MARGIN, H - MARGIN - 30, W - 2 * MARGIN, "left")
        cw = (W - 2 * MARGIN - 24) / 2
        main = [k for k in c["order"] if k in ("summary", "experience", "projects")]
        side = [k for k in c["order"] if k not in main]
        for x, kinds in ((MARGIN, main), (MARGIN + cw + 24, side)):
            f = Flow(cv, x, cw, top - 4, MARGIN, fixed=True)
            for k in kinds:
                section(f, k, c, fam, st)
    else:  # sidebar
        sw = 186

        def paint() -> None:
            cv.setFillGray(0.92)
            cv.rect(0, 0, sw, H, stroke=0, fill=1)
            cv.setFillGray(0)

        paint()
        size = 18.0
        while stringWidth(name, st.bold, size) > sw - 36:
            size -= 1
        cv.setFont(st.bold, size)
        cv.drawString(18, H - 60, name)
        y = draw_sidebar_contact(cv, c, st, 18, H - 78)
        side = [k for k in c["order"] if k in ("skills", "education", "certifications")]
        main = [k for k in c["order"] if k not in side]
        sf = Flow(cv, 18, sw - 36, y - 6, MARGIN, fixed=True)
        for k in side:
            section(sf, k, c, fam, st)
        mf = Flow(cv, sw + 24, W - sw - 24 - 40, H - MARGIN, MARGIN, newpage=paint)
        for k in main:
            section(mf, k, c, fam, st)
        pages = mf.pages
    cv.showPage()
    cv.save()
    return pages


# ---------------------------------------------------------------------------------------------
# Driver
# ---------------------------------------------------------------------------------------------
def axes_of(c: dict, fam: dict[str, str], pages: int) -> dict[str, str]:
    skipped = len(KINDS) - len(c["kinds"])
    return {
        "columns": fam["columns"], "heading_style": fam["heading"], "heading_rule": fam["rule"],
        "entry_style": fam["entry"], "name_placement": fam["name"],
        "date_format": {"mon_year": "Jan 2020", "slash": "01/2020", "iso": "2020-01",
                        "year": "2020"}[c["date_style"]],
        "present_word": c["present_word"],
        "bullet_glyph": c["glyph"], "heading_synonyms": c["syn"],
        "section_order": c["order_mode"],
        "sections_missing": "none" if skipped == 0 else ("some" if skipped <= 2 else "many"),
        "icons": "yes" if c["icons"] else "no", "pages": str(pages),
        "entries_without_bullets": "yes" if any(
            not e["bullets"] for e in c["experience"]) and "experience" in c["kinds"] else "no",
        "skills_layout": c["skills_layout"], "body_font": c["body_font"],
        "density": c["density"], "contact_sep": c["contact_sep"].strip(),
    }


def make_case(seed: int, family: str, i: int, out: Path) -> None:
    fam = FAMILIES[family]
    cid = f"{family}-{i + 1:02d}"
    d = out / cid
    shutil.rmtree(d, ignore_errors=True)
    d.mkdir(parents=True)
    for shrink in range(5):
        rng = Random(f"{seed}/{family}/{i}")
        c = make_content(rng, fam, shrink)
        try:
            pages = render(d / "resume.pdf", c, fam)
            break
        except Overflow:
            continue
    else:
        raise RuntimeError(f"{cid}: does not fit even with minimum content")
    meta = dict(id=cid, split=fam["split"], family=family, source="synthetic",
                generator="tools/gen_resumes.py", licence="MIT (this repository)",
                attribution="resume-lens contributors", redistributable=True,
                notes=f"seed {seed}, shrink {shrink}", axes=axes_of(c, fam, pages))
    (d / "gold.json").write_text(json.dumps(build_gold(c), indent=2, ensure_ascii=False) + "\n")
    (d / "meta.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--per-family", type=int, default=12)
    ap.add_argument("--out", default="eval/generated")
    ap.add_argument("--families-json", action="store_true",
                    help="print the family table (split and structural axes) and exit")
    a = ap.parse_args()
    if a.families_json:
        print(json.dumps(FAMILIES, indent=2))
        return
    register_fonts()
    out = Path(a.out)
    for family in FAMILIES:
        for i in range(a.per_family):
            make_case(a.seed, family, i, out)
    print(f"wrote {len(FAMILIES) * a.per_family} cases to {out}")


if __name__ == "__main__":
    main()
