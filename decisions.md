# Decisions

Newest first.

### 2026-11-27 — Layout signals recorded, ATS checks deferred
- **Decision:** Phase 1 records per-page column count, table count, image count and line counts in the top/bottom 6% bands (`PageLayout`), but makes no ATS judgements.
- **Why:** The task limits Phase 1 to the parser; later phases need these signals and they are cheap to collect during extraction.
- **Alternatives considered:** Computing ATS warnings now (out of scope); recording nothing (would force a second extraction pass later).
- **Tradeoff accepted:** The 6% band is a positional proxy, because PDFs have no real header/footer concept.
- **Source:** made-now

### 2026-11-27 — Experience title/organisation split by keyword, then position
- **Decision:** Header parts of an entry are classified with title keywords (engineer, intern, ...) and organisation evidence (strong: legal suffixes like Inc/Ltd/Pvt; weak: sector words like software/labs). Remaining slots fall back to the "Title, Org" order.
- **Why:** There is no layout-independent signal for which part is the title; keywords cover common cases, and sector words alone ("Software Engineer") must not mark an organisation.
- **Alternatives considered:** Pure position (wrong for "Org | Title" resumes); NER model (no heavy ML in Phase 1).
- **Tradeoff accepted:** With no keywords present, the positional fallback can still swap title and organisation, or take a location as the organisation.
- **Source:** made-now

### 2026-11-27 — Headings need vocabulary match plus a typographic cue
- **Decision:** A line is a heading when its whole normalised text is in the vocabulary and it is bold, larger than body text, uppercase or ends with ":". Unstyled documents accept vocabulary matches alone. Unknown styled headings become `other`, but only after a known heading (so the name line is never a section).
- **Why:** Vocabulary words ("Leadership", "Tools") also appear as plain body text inside sections.
- **Alternatives considered:** Vocabulary only (false splits in skills lists); typography only (job titles are bold too).
- **Tradeoff accepted:** Headings set in plain body style in an otherwise styled resume are missed.
- **Source:** made-now

### 2026-11-27 — Column detection by gutter search over text runs
- **Decision:** For each page, scan x positions in the middle 50% for a vertical band that few rows of text cross, with enough rows and at least 20% of words on each side. Rows that genuinely span the gutter (full-width header, table rows) act as barriers; between barriers the left column is emitted before the right. Words are assigned to columns before being grouped into lines.
- **Why:** Deterministic, no dependencies, handles the common "full-width header + two columns" layout, and keeps right-aligned dates in one-column resumes from looking like a second column.
- **Alternatives considered:** pdfplumber/pdfminer layout analysis (`LAParams` text boxes; less predictable ordering across columns); k-means on x0 (needs k, sensitive to indentation).
- **Tradeoff accepted:** At most two columns per page; a short element on the right of a header row is read after the left column of that block.
- **Source:** made-now

### 2026-11-27 — Uploads parsed in memory with python-multipart, not UploadFile
- **Decision:** `/parse` takes the raw `Request`, streams the body with a byte cap, and feeds python-multipart's `MultipartParser` with callbacks that write into a `bytearray`.
- **Why:** Starlette's form parser (behind `UploadFile`/`request.form()`) spools file parts over 1 MB to a temporary file on disk, which breaks the in-memory-only privacy rule for files up to the 5 MB limit. Streaming also lets oversize uploads be rejected before they are fully read.
- **Alternatives considered:** `UploadFile` (writes to disk); raising Starlette's `spool_max_size` (global mutable class attribute, easy to regress); `await request.body()` (reads unbounded bodies into memory before checking size).
- **Tradeoff accepted:** The OpenAPI request schema is declared by hand (`openapi_extra`), and multipart handling is our code to maintain.
- **Source:** made-now

### 2026-11-27 — pdfplumber for PDF extraction
- **Decision:** Use pdfplumber (on pdfminer.six) with `unicode_norm="NFKC"`, opened from `BytesIO`; never `repair=True`.
- **Why:** Gives per-word bounding boxes, font names and sizes, table finding and link annotations, pure Python, light on memory. `repair=True` shells out to ghostscript, which writes temp files.
- **Alternatives considered:** PyMuPDF (AGPL licence, conflicts with MIT distribution); pypdf (no reliable word geometry).
- **Tradeoff accepted:** Slower than PyMuPDF on large files; no OCR for scanned resumes.
- **Source:** made-now

### 2026-11-27 — Python 3.12 + uv, FastAPI, src layout
- **Decision:** Backend is a uv-managed src-layout package `resume_lens`, Python pinned to 3.12 (`.python-version`, `requires-python <3.13`), FastAPI + uvicorn, ruff + pytest, reportlab only as a dev dependency for synthetic fixtures.
- **Why:** Required by the Phase 1 brief; src layout keeps tests honest about the installed package.
- **Alternatives considered:** None (specified).
- **Tradeoff accepted:** Starlette now warns that `httpx` with its TestClient is deprecated in favour of `httpx2`; httpx kept as specified.
- **Source:** made-now
