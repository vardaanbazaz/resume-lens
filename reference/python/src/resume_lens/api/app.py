"""FastAPI application.

Privacy: uploads are handled in memory only (see ``upload.py``) and logs carry only sizes,
page counts, timings and error codes. Error responses use fixed messages.
"""

from __future__ import annotations

import logging
import time

from fastapi import FastAPI, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from ..parsing.errors import ParseError
from ..parsing.models import ParsedResume
from ..parsing.pipeline import parse_pdf_bytes
from .config import LOCALHOST_ORIGIN_REGEX, MULTIPART_OVERHEAD_BYTES, Settings, load_settings
from .upload import UploadError, read_pdf_part

log = logging.getLogger("resume_lens")

_PARSE_STATUS = {
    "not_a_pdf": 415,
    "encrypted_pdf": 422,
    "invalid_pdf": 422,
    "too_many_pages": 422,
    "empty_pdf": 422,
}

_UPLOAD_SCHEMA = {
    "requestBody": {
        "required": True,
        "content": {
            "multipart/form-data": {
                "schema": {
                    "type": "object",
                    "required": ["file"],
                    "properties": {"file": {"type": "string", "format": "binary"}},
                }
            }
        },
    }
}


def _error(status: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status, content={"error": {"code": code, "message": message}})


def _configure_logging() -> None:
    """Give the app logger a handler (uvicorn only configures its own loggers)."""
    if not log.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(logging.Formatter("%(levelname)s:     resume_lens %(message)s"))
        log.addHandler(handler)
        log.setLevel(logging.INFO)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    _configure_logging()
    app = FastAPI(title="resume-lens", version="0.1.0")

    cors_kwargs: dict[str, object] = (
        {"allow_origins": list(settings.cors_origins)}
        if settings.cors_origins
        else {"allow_origin_regex": LOCALHOST_ORIGIN_REGEX}
    )
    app.add_middleware(
        CORSMiddleware,
        allow_methods=["GET", "POST"],
        allow_headers=["*"],
        allow_credentials=False,
        **cors_kwargs,  # type: ignore[arg-type]
    )

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, exc: Exception) -> JSONResponse:
        log.error("unhandled error type=%s", type(exc).__name__)  # never str(exc)
        return _error(500, "internal_error", "Internal error.")

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @app.post("/parse", response_model=ParsedResume, openapi_extra=_UPLOAD_SCHEMA)
    async def parse(request: Request) -> ParsedResume | JSONResponse:
        started = time.perf_counter()
        try:
            data = await read_pdf_part(
                request, settings.max_upload_bytes, MULTIPART_OVERHEAD_BYTES
            )
        except UploadError as err:
            log.info("parse rejected code=%s", err.code)
            return _error(err.status, err.code, err.message)
        try:
            result = await run_in_threadpool(parse_pdf_bytes, data, settings.max_pages)
        except ParseError as err:
            log.info("parse rejected code=%s bytes=%d", err.code, len(data))
            return _error(_PARSE_STATUS.get(err.code, 422), err.code, err.message)
        except Exception as exc:
            # Handled here, not by the app-level handler: Starlette re-raises after that one
            # runs, and uvicorn would then log the traceback, whose message can quote
            # resume text (e.g. pydantic's input_value).
            log.error("parse failed type=%s bytes=%d", type(exc).__name__, len(data))
            return _error(500, "internal_error", "Internal error.")
        elapsed_ms = (time.perf_counter() - started) * 1000
        log.info(
            "parse ok bytes=%d pages=%d ms=%.1f", len(data), result.page_count, elapsed_ms
        )
        return result

    return app


app = create_app()
