"""Uploads must never touch the disk.

Starlette's form parser spools file parts over 1 MB into a temporary file, so the fixture here
is deliberately larger than 1 MB: a test with a small file would pass even with ``UploadFile``.
"""

from __future__ import annotations

import builtins
import os
import tempfile
from collections.abc import Iterator
from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient

import pdf_factory
from pdf_factory import FAKE

_WRITE_FLAGS = os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_APPEND | os.O_TRUNC
_WRITE_FLAGS |= getattr(os, "O_TMPFILE", 0)


class DiskWriteAttempt(AssertionError):
    pass


@contextmanager
def no_disk_writes(attempts: list[str]) -> Iterator[None]:
    real_os_open = os.open
    real_open = builtins.open

    def guarded_os_open(path, flags, *args, **kwargs):  # type: ignore[no-untyped-def]
        if flags & _WRITE_FLAGS:
            attempts.append(f"os.open {path!r}")
            raise DiskWriteAttempt(f"os.open with write flags: {path!r}")
        return real_os_open(path, flags, *args, **kwargs)

    def guarded_open(file, mode="r", *args, **kwargs):  # type: ignore[no-untyped-def]
        if isinstance(file, int):
            return real_open(file, mode, *args, **kwargs)
        if any(m in mode for m in "wax+"):
            attempts.append(f"open {file!r} {mode}")
            raise DiskWriteAttempt(f"open for writing: {file!r}")
        return real_open(file, mode, *args, **kwargs)

    mp = pytest.MonkeyPatch()
    mp.setattr(os, "open", guarded_os_open)
    mp.setattr(builtins, "open", guarded_open)
    try:
        yield
    finally:
        mp.undo()


def test_guard_catches_temp_files() -> None:
    """Positive control: the guard really fires for the kind of write Starlette would do."""
    attempts: list[str] = []
    with no_disk_writes(attempts), pytest.raises(DiskWriteAttempt), tempfile.TemporaryFile():
        pass
    with (
        no_disk_writes(attempts),
        pytest.raises(DiskWriteAttempt),
        tempfile.SpooledTemporaryFile(max_size=10) as spool,
    ):
        spool.write(b"x" * 100)  # exceeding max_size rolls over to a real temp file
    assert len(attempts) == 2


def test_parse_large_upload_writes_nothing_to_disk(client: TestClient) -> None:
    data = pdf_factory.single_column_pdf(padding_bytes=1_500_000)
    assert 1_048_576 < len(data) < 5 * 1024 * 1024

    attempts: list[str] = []
    with no_disk_writes(attempts):
        resp = client.post("/parse", files={"file": ("resume.pdf", data, "application/pdf")})
    assert attempts == []
    assert resp.status_code == 200, resp.text
    assert resp.json()["name"] == FAKE["name"]


def test_rejected_upload_writes_nothing_to_disk(client: TestClient) -> None:
    attempts: list[str] = []
    with no_disk_writes(attempts):
        resp = client.post(
            "/parse",
            files={"file": ("resume.pdf", b"%PDF-1.4\n" + b"0" * (6 * 1024 * 1024),
                            "application/pdf")},
        )
    assert attempts == []
    assert resp.status_code == 413
