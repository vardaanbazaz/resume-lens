from __future__ import annotations

from resume_lens.parsing import parse_pdf_bytes
from resume_lens.parsing.fields import (
    annotation_contacts,
    extract_education,
    extract_email,
    extract_experience,
    extract_links,
    extract_phone,
    extract_projects,
    extract_skills,
    find_date_range,
    looks_like_name,
    split_skill_items,
)
from resume_lens.parsing.sections import SectionBlock

import pdf_factory
from conftest import make_line
from pdf_factory import FAKE


def _block(kind, texts, bold=()):  # type: ignore[no-untyped-def]
    lines = [make_line(t, bold=i in bold, top=10 + 14 * i) for i, t in enumerate(texts)]
    return [SectionBlock(kind=kind, title=kind.upper(), page=1, lines=lines)]


# --- name ------------------------------------------------------------------------------------


def test_name_from_pdf(single_pdf: bytes) -> None:
    assert parse_pdf_bytes(single_pdf).name == FAKE["name"]


def test_name_none_when_top_line_is_not_a_name() -> None:
    data = pdf_factory.plain_pdf([
        ("Curriculum Vitae 2024", "Helvetica-Bold", 20),
        ("Jane Example", "Helvetica", 10),
    ])
    assert parse_pdf_bytes(data).name is None


def test_looks_like_name() -> None:
    assert looks_like_name("Jane Q. Example")
    assert looks_like_name("JOHN O'PLACEHOLDER")
    assert not looks_like_name("Jane")
    assert not looks_like_name("jane.example@example.com")
    assert not looks_like_name("Work Experience")
    assert not looks_like_name("Room 101 Example Street")


# --- contact ---------------------------------------------------------------------------------


def test_email() -> None:
    assert extract_email("Contact: jane.example@example.com | x") == "jane.example@example.com"
    assert extract_email("no email here") is None


def test_phone_formats() -> None:
    assert extract_phone("Phone: +1 555-010-0199") == "+1 555-010-0199"
    assert extract_phone("(555) 010-0123") == "(555) 010-0123"
    assert extract_phone("+91 98765 00000") == "+91 98765 00000"


def test_phone_does_not_merge_across_lines() -> None:
    assert extract_phone("Example City 560001\n+91 98765 00000") == "+91 98765 00000"


def test_phone_ignores_dates_and_scores() -> None:
    assert extract_phone("2019 - 2023") is None
    assert extract_phone("Jan 2019 - Dec 2023 2024") is None
    assert extract_phone("2015 2016 2017") is None
    assert extract_phone("CGPA 9.1/10") is None
    assert extract_phone("no phone") is None


def test_links_from_text_and_annotations() -> None:
    links = extract_links(
        "linkedin.com/in/jane-example | https://jane-example.example.org/portfolio.",
        ["https://github.com/jane-example", "mailto:jane.example@example.com"],
    )
    assert links.linkedin == "linkedin.com/in/jane-example"
    assert links.github == "https://github.com/jane-example"
    assert links.other == ["https://jane-example.example.org/portfolio"]


def test_links_deduplicated() -> None:
    links = extract_links("github.com/jane-example", ["https://www.github.com/jane-example/"])
    assert links.github == "github.com/jane-example" and links.other == []


def test_annotation_contacts() -> None:
    email, phone = annotation_contacts(["mailto:jane.example@example.com", "tel:+15550100199"])
    assert email == "jane.example@example.com" and phone == "+15550100199"


def test_contact_fields_from_pdf(single_pdf: bytes) -> None:
    r = parse_pdf_bytes(single_pdf)
    assert r.email == FAKE["email"]
    assert r.phone == FAKE["phone"]
    assert r.links.linkedin == FAKE["linkedin"]
    assert r.links.github == FAKE["github_uri"]


# --- skills ----------------------------------------------------------------------------------


def test_split_skill_items_respects_parentheses() -> None:
    assert split_skill_items("Python (NumPy, Pandas), Go | SQL; Rust • C") == [
        "Python (NumPy, Pandas)", "Go", "SQL", "Rust", "C",
    ]


def test_extract_skills_labels_bullets_and_dedupe() -> None:
    blocks = _block("skills", [
        "Languages: Python, Go",
        "• Docker | Kubernetes",
        "Frameworks:",
        "- FastAPI, python",
        "Worked closely with many teams to deliver large projects on time",
    ])
    assert extract_skills(blocks) == ["Python", "Go", "Docker", "Kubernetes", "FastAPI"]


def test_skills_from_table(table_pdf: bytes) -> None:
    assert parse_pdf_bytes(table_pdf).skills == ["Python", "SQL", "Go"]


# --- dates / education -----------------------------------------------------------------------


def test_find_date_range() -> None:
    assert find_date_range("Jan 2021 - Present")[:2] == ("Jan 2021", "Present")  # type: ignore[index]
    assert find_date_range("June 2019 – Dec. 2020")[:2] == ("June 2019", "Dec. 2020")  # type: ignore[index]
    assert find_date_range("03/2018 to 04/2020")[:2] == ("03/2018", "04/2020")  # type: ignore[index]
    assert find_date_range("Graduated 2020") is None


def test_education_entries() -> None:
    blocks = _block("education", [
        "B.Tech in Computer Science, Example Institute of Technology  2015 - 2019",
        "CGPA: 8.7/10",
        "Class XII, Example Public School",
        "2015  92%",
    ])
    first, second = extract_education(blocks)
    assert first.degree == "B.Tech in Computer Science"
    assert first.institution == "Example Institute of Technology"
    assert (first.start_year, first.end_year) == ("2015", "2019")
    assert first.score == "CGPA: 8.7/10"
    assert second.degree == "Class XII"
    assert second.institution == "Example Public School"
    assert second.end_year == "2015" and second.score == "92%"


def test_education_unknown_lines_give_nothing() -> None:
    assert extract_education(_block("education", ["Some unrelated text"])) == []


def test_education_from_pdf(single_pdf: bytes) -> None:
    (edu,) = parse_pdf_bytes(single_pdf).education
    assert edu.degree == "B.Tech in Computer Science"
    assert edu.institution == "Example Institute of Technology"
    assert (edu.start_year, edu.end_year) == ("2015", "2019")


# --- experience / projects -------------------------------------------------------------------


def test_experience_entries() -> None:
    blocks = _block(
        "experience",
        [
            "Senior Developer | Example Software Pvt Ltd  Jan 2021 - Present",
            "• Shipped feature one",
            "that wrapped onto a second line",
            "• Shipped feature two",
            "Placeholder Labs, Research Intern",
            "May 2019 - Aug 2019",
            "- Tested things",
        ],
        bold=(0, 4),
    )
    first, second = extract_experience(blocks)
    assert first.title == "Senior Developer"
    assert first.organization == "Example Software Pvt Ltd"
    assert (first.start, first.end) == ("Jan 2021", "Present")
    assert first.bullets == ["Shipped feature one that wrapped onto a second line",
                             "Shipped feature two"]
    assert second.title == "Research Intern"
    assert second.organization == "Placeholder Labs"
    assert (second.start, second.end) == ("May 2019", "Aug 2019")
    assert second.bullets == ["Tested things"]


def test_experience_without_cues_leaves_org_empty() -> None:
    (entry,) = extract_experience(_block("experience", ["Barista", "• Made coffee"]))
    assert entry.title == "Barista" and entry.organization is None and entry.start is None


def test_experience_from_pdf(single_pdf: bytes) -> None:
    first, second = parse_pdf_bytes(single_pdf).experience
    assert (first.title, first.organization) == ("Software Engineer", "Example Widgets Inc.")
    assert (first.start, first.end) == ("Jan 2021", "Present")
    assert len(first.bullets) == 2 and first.bullets[0].endswith("forty percent.")
    assert (second.title, second.organization) == ("Data Analyst Intern", "Sample Analytics Ltd")
    assert (second.start, second.end) == ("Jun 2019", "Dec 2020")


def test_projects() -> None:
    blocks = _block(
        "projects",
        ["Resume Toolkit | Python", "• Parsed PDFs", "Chess Bot", "• Played chess"],
        bold=(0, 2),
    )
    first, second = extract_projects(blocks)
    assert first.title == "Resume Toolkit" and first.organization is None
    assert first.bullets == ["Parsed PDFs"]
    assert second.title == "Chess Bot"


def test_empty_sections_give_empty_fields() -> None:
    assert extract_experience([]) == []
    assert extract_projects([]) == []
    assert extract_skills([]) == []
