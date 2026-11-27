from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from resume_lens.api.app import create_app
from resume_lens.api.config import Settings
from resume_lens.parsing.extract import Line, Word

import pdf_factory


@pytest.fixture(scope="session")
def single_pdf() -> bytes:
    return pdf_factory.single_column_pdf()


@pytest.fixture(scope="session")
def two_col_pdf() -> bytes:
    return pdf_factory.two_column_pdf()


@pytest.fixture(scope="session")
def table_pdf() -> bytes:
    return pdf_factory.table_pdf()


@pytest.fixture()
def client() -> TestClient:
    return TestClient(create_app(Settings(cors_origins=())))


def make_line(
    text: str,
    *,
    size: float = 10.0,
    bold: bool = False,
    top: float = 100.0,
    x: float = 50.0,
    page: int = 1,
) -> Line:
    """Build a Line from text for unit tests (one Word per token, normal spacing)."""
    words = []
    cursor = x
    for token in text.split():
        width = len(token) * size * 0.5
        words.append(
            Word(
                text=token,
                x0=cursor,
                x1=cursor + width,
                top=top,
                bottom=top + size,
                fontname="Helvetica-Bold" if bold else "Helvetica",
                size=size,
                bold=bold,
            )
        )
        cursor += width + size * 0.25
    return Line(words=words, page=page)
