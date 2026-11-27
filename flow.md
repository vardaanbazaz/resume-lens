# Flow

## Entry points

| Entry | File | What starts |
|---|---|---|
| HTTP server | `backend/src/resume_lens/api/app.py:app` (module-level `create_app()`) | `uvicorn resume_lens.api.app:app` (`make dev`) |
| `GET /health` | `api/app.py:create_app.health` | liveness check |
| `POST /parse` | `api/app.py:create_app.parse` | upload -> `ParsedResume` JSON |
| Library | `parsing/pipeline.py:parse_pdf_bytes` | bytes -> `ParsedResume`, no HTTP |
| Tests | `backend/tests/` | `uv run pytest -q` (fixtures built by `tests/pdf_factory.py`) |

No background jobs or CLI commands yet.

## Startup

1. uvicorn imports `resume_lens.api.app`, which runs `create_app()`.
2. `api/config.py:load_settings` reads `RESUME_LENS_CORS_ORIGINS` (wildcard dropped; empty means a localhost-only origin regex).
3. CORS middleware and a catch-all 500 handler (logs exception type only) are installed; routes registered.
4. Importing `parsing/pipeline.py` sets the `pdfminer` logger to ERROR.

## POST /parse

```mermaid
flowchart TD
    A[api/app.py:parse] --> B[api/upload.py:read_pdf_part]
    B -->|415/400/413 UploadError| X[JSON error, fixed message]
    B --> C[run_in_threadpool: parsing/pipeline.py:parse_pdf_bytes]
    C --> D[pipeline.py:build_document]
    D -->|magic / encrypted / pages / corrupt| Y[ParseError -> 415/422]
    D --> E[extract.py:extract_document]
    E --> F[extract.py:extract_page per page]
    C --> G[pipeline.py:parse_document]
    G --> H[sections.py:split_sections]
    G --> I[fields.py extractors]
    G --> J[pipeline.py:_warnings]
    G --> K[models.py:ParsedResume]
```

## Call graph

- `api/app.py:parse`
  - `api/upload.py:read_pdf_part` — checks content type and `Content-Length`, streams `request.stream()` with a byte cap into `python_multipart.MultipartParser`; keeps only the `file` part in a `bytearray`.
  - `parsing/pipeline.py:parse_pdf_bytes` (in a worker thread)
    - `pipeline.py:build_document`
      - `pipeline.py:has_pdf_magic`
      - `pdfplumber.open(BytesIO, unicode_norm="NFKC")` — encryption check (`pdf.doc.encryption`), page count, then
      - `extract.py:extract_document` -> `extract.py:extract_page` (per page, then `page.close()`)
        - `extract.py:_extract_words` (pdfplumber `extract_words` with font name/size; bold from font name)
        - `page.find_tables()` -> table bboxes; table words excluded from gutter search
        - `extract.py:find_gutter` -> `_cluster_rows`, `_runs`
        - one column: `extract.py:_lines_from_words`; two columns: `extract.py:_order_with_gutter`
        - header/footer band flags, page-number artifacts
    - `pipeline.py:parse_document`
      - `sections.py:split_sections` -> `body_typography`, `heading_kind` -> `classify_heading` -> `normalize_heading`
      - `fields.py:extract_name` (page 1 top zone) -> `looks_like_name`
      - `fields.py:contact_text`, `extract_email`, `extract_phone`, `annotation_contacts`, `extract_links`
      - `fields.py:extract_skills` -> `strip_bullet`, `split_skill_items`
      - `fields.py:extract_education` -> `_parts`, `find_date_range`
      - `fields.py:extract_experience` / `extract_projects` -> `_build_entries` -> `_parts`, `_assign_title_org`
      - `pipeline.py:_warnings`
  - any other exception from the parser -> 500 `internal_error`, logs `parse failed type=` only (handled in the route so Starlette never re-raises it to uvicorn)
  - logs `parse ok bytes= pages= ms=` (no content); the dev server runs with `--no-access-log` so client IPs are not logged
