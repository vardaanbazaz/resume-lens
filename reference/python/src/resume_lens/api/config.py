"""Runtime settings read from environment variables."""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
MAX_PAGES = 5
# Allowance for the multipart envelope (boundaries, part headers) on top of the file itself.
MULTIPART_OVERHEAD_BYTES = 16 * 1024

CORS_ENV = "RESUME_LENS_CORS_ORIGINS"
LOCALHOST_ORIGIN_REGEX = r"^https?://(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$"

log = logging.getLogger("resume_lens")


@dataclass(frozen=True)
class Settings:
    cors_origins: tuple[str, ...]  # explicit list; empty means "localhost on any port"
    max_upload_bytes: int = MAX_UPLOAD_BYTES
    max_pages: int = MAX_PAGES


def load_settings() -> Settings:
    raw = os.environ.get(CORS_ENV, "")
    origins = tuple(o.strip().rstrip("/") for o in raw.split(",") if o.strip())
    if "*" in origins:
        log.warning("Wildcard CORS origin ignored; list explicit origins in %s", CORS_ENV)
        origins = tuple(o for o in origins if o != "*")
    return Settings(cors_origins=origins)
