"""Pydantic schema for the parser output (``ParsedResume``)."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

PARSER_VERSION = "0.1.0"

SectionKind = Literal[
    "header",  # content before the first heading (usually name and contact block)
    "summary",
    "experience",
    "education",
    "skills",
    "projects",
    "certifications",
    "achievements",
    "publications",
    "activities",
    "languages",
    "interests",
    "references",
    "other",  # a heading was detected but is not in the vocabulary
]


class Links(BaseModel):
    linkedin: str | None = None
    github: str | None = None
    other: list[str] = Field(default_factory=list)


class EducationEntry(BaseModel):
    degree: str | None = None
    institution: str | None = None
    start_year: str | None = None
    end_year: str | None = None
    score: str | None = Field(default=None, description="GPA / CGPA / percentage, as written")


class ExperienceEntry(BaseModel):
    title: str | None = None
    organization: str | None = None
    start: str | None = Field(default=None, description="Start of the date range, as written")
    end: str | None = Field(default=None, description="End of the date range (may be 'Present')")
    bullets: list[str] = Field(default_factory=list)


class ProjectEntry(ExperienceEntry):
    """Same shape as an experience entry; ``organization`` is usually empty."""


class Section(BaseModel):
    kind: SectionKind
    title: str | None = Field(default=None, description="Heading text as written; None for header")
    page: int = Field(description="1-based page where the section starts")
    lines: list[str] = Field(default_factory=list)


class PageLayout(BaseModel):
    """Layout signals recorded for later phases (ATS checks). No resume text here."""

    page_number: int
    width: float
    height: float
    word_count: int
    line_count: int
    column_count: int
    table_count: int
    image_count: int
    header_zone_line_count: int = Field(description="Lines in the top band of the page")
    footer_zone_line_count: int = Field(description="Lines in the bottom band of the page")


class ParseWarning(BaseModel):
    code: str
    message: str


class ParsedResume(BaseModel):
    parser_version: str = PARSER_VERSION
    page_count: int
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    links: Links = Field(default_factory=Links)
    skills: list[str] = Field(default_factory=list)
    education: list[EducationEntry] = Field(default_factory=list)
    experience: list[ExperienceEntry] = Field(default_factory=list)
    projects: list[ProjectEntry] = Field(default_factory=list)
    sections: list[Section] = Field(default_factory=list)
    layout: list[PageLayout] = Field(default_factory=list)
    warnings: list[ParseWarning] = Field(default_factory=list)
