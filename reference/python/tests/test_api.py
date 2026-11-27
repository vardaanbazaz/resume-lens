from __future__ import annotations

import logging

import pytest
from fastapi.testclient import TestClient

from resume_lens.api.app import create_app
from resume_lens.api.config import MAX_UPLOAD_BYTES, load_settings

import pdf_factory
from pdf_factory import FAKE


def _post(client: TestClient, data: bytes, field: str = "file", ctype: str = "application/pdf"):
    return client.post("/parse", files={field: ("resume.pdf", data, ctype)})


def _err(resp) -> str:  # type: ignore[no-untyped-def]
    return resp.json()["error"]["code"]


def test_health(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200 and resp.json() == {"status": "ok"}


def test_parse_ok(client: TestClient, single_pdf: bytes) -> None:
    resp = _post(client, single_pdf)
    assert resp.status_code == 200
    body = resp.json()
    assert body["name"] == FAKE["name"]
    assert body["page_count"] == 1
    assert body["layout"][0]["column_count"] == 1
    assert {"sections", "skills", "education", "experience", "projects", "warnings"} <= body.keys()


def test_rejects_too_large(client: TestClient) -> None:
    resp = _post(client, b"%PDF-1.4\n" + b"0" * MAX_UPLOAD_BYTES)
    assert resp.status_code == 413 and _err(resp) == "file_too_large"


def test_rejects_too_large_when_streamed_without_content_length(client: TestClient) -> None:
    boundary = "testboundary"
    head = (
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.pdf\"\r\n"
        "Content-Type: application/pdf\r\n\r\n%PDF-1.4\n"
    ).encode()

    def body():  # type: ignore[no-untyped-def]
        yield head
        chunk = b"0" * 65536
        for _ in range(MAX_UPLOAD_BYTES // len(chunk) + 2):
            yield chunk
        yield f"\r\n--{boundary}--\r\n".encode()

    resp = client.post(
        "/parse",
        content=body(),
        headers={"content-type": f"multipart/form-data; boundary={boundary}"},
    )
    assert resp.status_code == 413 and _err(resp) == "file_too_large"


def test_rejects_too_many_pages(client: TestClient) -> None:
    assert _post(client, pdf_factory.multipage_pdf(5)).status_code == 200
    resp = _post(client, pdf_factory.multipage_pdf(6))
    assert resp.status_code == 422 and _err(resp) == "too_many_pages"


def test_magic_bytes_checked_not_content_type(client: TestClient) -> None:
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 100
    resp = _post(client, png, ctype="application/pdf")
    assert resp.status_code == 415 and _err(resp) == "not_a_pdf"


@pytest.mark.parametrize("user_password", ["user-secret", ""])
def test_rejects_encrypted(client: TestClient, user_password: str) -> None:
    resp = _post(client, pdf_factory.encrypted_pdf(user_password))
    assert resp.status_code == 422 and _err(resp) == "encrypted_pdf"


def test_rejects_corrupt_pdf(client: TestClient) -> None:
    resp = _post(client, b"%PDF-1.7\n" + b"this is not really a pdf" * 20)
    assert resp.status_code == 422 and _err(resp) == "invalid_pdf"


def test_rejects_missing_file(client: TestClient, single_pdf: bytes) -> None:
    resp = _post(client, single_pdf, field="document")
    assert resp.status_code == 400 and _err(resp) == "missing_file"


def test_rejects_empty_file(client: TestClient) -> None:
    resp = _post(client, b"")
    assert resp.status_code == 400 and _err(resp) == "empty_file"


def test_rejects_two_files(client: TestClient, single_pdf: bytes) -> None:
    resp = client.post(
        "/parse",
        files=[("file", ("a.pdf", single_pdf, "application/pdf")),
               ("file", ("b.pdf", single_pdf, "application/pdf"))],
    )
    assert resp.status_code == 400 and _err(resp) == "too_many_files"


def test_rejects_non_multipart(client: TestClient) -> None:
    resp = client.post("/parse", json={"file": "x"})
    assert resp.status_code == 415 and _err(resp) == "unsupported_media_type"
    resp = client.post("/parse", content=b"x", headers={"content-type": "multipart/form-data"})
    assert resp.status_code == 400


def test_errors_and_logs_contain_no_resume_content(
    client: TestClient, single_pdf: bytes, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level(logging.DEBUG)
    responses = [
        _post(client, single_pdf),
        _post(client, pdf_factory.multipage_pdf(6)),
        _post(client, b"%PDF-1.7\n" + FAKE["name"].encode() * 10),
    ]
    assert [r.status_code for r in responses] == [200, 422, 422]
    for r in responses[1:]:
        assert FAKE["name"] not in r.text and "Synthetic" not in r.text
    logged = "\n".join(rec.getMessage() for rec in caplog.records)
    assert "parse ok bytes=" in logged
    for secret in (FAKE["name"], "Jane", FAKE["email"], FAKE["phone"], "Python", "resume.pdf"):
        assert secret not in logged


def test_unexpected_error_is_contained(
    client: TestClient, single_pdf: bytes, monkeypatch: pytest.MonkeyPatch,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """A crash inside the parser returns a clean 500 and never surfaces its message."""

    def boom(*_args: object) -> None:
        raise ValueError(f"input_value={FAKE['name']}")

    monkeypatch.setattr("resume_lens.api.app.parse_pdf_bytes", boom)
    caplog.set_level(logging.DEBUG)
    resp = _post(client, single_pdf)  # TestClient re-raises if the exception escapes the app
    assert resp.status_code == 500 and _err(resp) == "internal_error"
    assert FAKE["name"] not in resp.text
    logged = "\n".join(rec.getMessage() for rec in caplog.records)
    assert "parse failed type=ValueError" in logged and FAKE["name"] not in logged


def test_cors_default_allows_localhost_only(client: TestClient) -> None:
    def preflight(origin: str):  # type: ignore[no-untyped-def]
        return client.options(
            "/parse", headers={"Origin": origin, "Access-Control-Request-Method": "POST"}
        )

    ok = preflight("http://localhost:5173")
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert preflight("http://127.0.0.1:3000").status_code == 200
    bad = preflight("https://evil.example.net")
    assert "access-control-allow-origin" not in bad.headers
    bad2 = preflight("http://localhost.evil.example.net")
    assert "access-control-allow-origin" not in bad2.headers


def test_cors_origins_from_env(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("RESUME_LENS_CORS_ORIGINS", "https://app.example.com, *")
    settings = load_settings()
    assert settings.cors_origins == ("https://app.example.com",)  # wildcard dropped
    client = TestClient(create_app(settings))
    headers = {"Access-Control-Request-Method": "POST"}
    ok = client.options("/parse", headers={"Origin": "https://app.example.com", **headers})
    assert ok.headers.get("access-control-allow-origin") == "https://app.example.com"
    local = client.options("/parse", headers={"Origin": "http://localhost:5173", **headers})
    assert "access-control-allow-origin" not in local.headers
