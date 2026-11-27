# Decisions

Newest first.

### 2026-11-27 — Pivot to a browser-only TypeScript app; Python parser frozen as reference
- **Decision:** The product becomes a static Vite + React + TypeScript app with no server. Parsing runs in a Web Worker in the browser. The Phase 1 Python package moves to `reference/python/` (plain `mv`), is frozen, and gains only `KNOWN_ISSUES.md`, which lists the failures seen on a real LaTeX-style resume as the baseline the port must beat.
- **Why:** With no server, resume data cannot leave the device, which makes privacy structural instead of a policy. The app can also be hosted on Vercel or GitHub Pages at no running cost.
- **Alternatives considered:** Keeping FastAPI and adding a frontend (resumes would still be uploaded); Pyodide in the browser (heavy download, slow start-up); deleting the Python code (we would lose the behavioural reference and its tests).
- **Tradeoff accepted:** The parser is rewritten in TypeScript, and two implementations exist for a while. The Python service's in-memory upload handling is no longer used.
- **Source:** made-now

### 2026-11-27 — pdf.js for extraction; real font names via operator list + commonObjs
- **Decision:** Use `pdfjs-dist` (Apache-2.0). Open documents with `fontExtraProperties: true`. Call `page.getOperatorList()` before `getTextContent()`, then read each item's font from `page.commonObjs` (`name` with the subset prefix stripped, plus pdf.js' own `bold`/`italic`/`black` flags). Bold and italic come from the font name or from those flags.
- **Why:** `getTextContent().styles` only gives generic families ("sans-serif"), so bold/italic detection needs the real font name. Verified in the Node legacy build: without `fontExtraProperties`, `name` is undefined even after the operator list has run. The same operator list also gives a cheap image count.
- **Alternatives considered:** Parsing font dictionaries ourselves (duplicates pdf.js); `styles[].fontFamily` (no weight information); pdf-lib or other libraries (no text-geometry API).
- **Tradeoff accepted:** `getOperatorList()` decodes images, which costs time and memory on image-heavy PDFs. The browser bundle includes pdf.js, about 1.6 MB for the worker chunk.
- **Source:** made-now

### 2026-11-27 — Word breaks from horizontal gaps (WORD_GAP_FACTOR = 0.25)
- **Decision:** Each pdf.js text item is split on whitespace into fragments, with positions estimated in proportion to character count. Fragments are grouped into rows by vertical overlap and sorted by x. Adjacent fragments join into one word only when the gap between them is below `WORD_GAP_FACTOR` (0.25) × font size (`app/src/core/words.ts`). Whitespace inside an item always breaks. A whitespace-only item between two fragments (pdf.js' own gap marker, e.g. at a font change) breaks once the real gap is at least `SPACED_GAP_FACTOR` (0.1) × size. A change between icon-font and text glyphs always breaks. Overprinted duplicates (fake bold) are dropped and marked bold.
- **Why:** LaTeX-style PDFs position words with moves and no space glyphs, which glued words together in the Python parser. Letter gaps from kerning and tracking sit well below 0.1 × size, and ordinary word gaps are 0.25–0.4 × size. TeX can shrink a space to about 0.22 em in tightly justified lines; those fall under 0.25, so pdf.js' whitespace markers with the 0.1 floor catch them (tested with regular "by" followed by bold "40%" at 0.22 em). Icons often sit about 1 pt from their label, so a gap rule alone would merge them.
- **Alternatives considered:** Trusting pdf.js' inserted spaces only (no control over the threshold, and items split across fonts are not merged); a fixed point tolerance like pdfplumber's `x_tolerance=2` (does not scale with font size; this is what caused the glued words).
- **Tradeoff accepted:** Positions inside a multi-word item are estimates. A gap below 0.25 em with no pdf.js marker still joins words, and `missing_spaces_suspected` is the safety net for that. Passing the fixtures does not prove that a real LaTeX resume is fixed: pdf.js' own item merging restores most of the spacing in `positional_gaps.pdf`, so the gap rule is exercised mainly by its mixed-font line and the unit tests.
- **Source:** made-now

### 2026-11-27 — Icon fonts flagged by name; text excludes them, rawText keeps them
- **Decision:** Words from fonts whose names match `/awesome|icon|symbol|dingbat|material|glyph/i` get `iconFont: true`. `Line.text` and segments exclude them, and `Line.rawText` includes them. Each page records only the icon glyph count and the icon font names, never the glyphs. An `icon_font_glyphs` warning with a fixed message is raised.
- **Why:** In the Python parser, icon glyphs leaked into contact text as `#` and `§`. Font names are the only reliable signal, because icon glyphs map to arbitrary code points.
- **Alternatives considered:** Filtering by private-use code points (misses icon fonts mapped to ASCII, which is exactly the observed failure); dropping icon glyphs entirely (the ATS phase needs to know they exist).
- **Tradeoff accepted:** The regex also matches `Symbol` and `ZapfDingbats`, which many resumes use only for bullet glyphs. Those bullets disappear from `text` and trigger the warning.
- **Source:** made-now

### 2026-11-27 — Lines carry segments with their own style
- **Decision:** Each line has `segments`: runs split at gaps wider than max(10 pt, 1.2 × size), each with `x0`, `x1`, `text` and its own `bold`/`italic` (60% of characters). Line-level `bold`/`italic` keep the Python rule (60% of the whole line's characters).
- **Why:** Phase 2B must tell a left-aligned organisation (bold) or role (italic) from right-aligned location or dates on the same baseline. In the aligned fixture, an organisation line with a regular location falls below 60% bold overall.
- **Alternatives considered:** Splitting such lines into two lines (breaks the line = baseline model and the Python parity); style on lines only (loses the left/right distinction).
- **Tradeoff accepted:** The output carries some redundancy (words, segments and line text).
- **Source:** made-now

### 2026-11-27 — Letter-spaced headings keep their word boundaries
- **Decision:** When every token on a line is a single character, letters are grouped into words wherever the gap exceeds 1.8 × the median letter gap. Text with double spaces is split the same way. As a last resort, a lookup of vocabulary phrases with spaces removed is used.
- **Why:** The Python `normalize_heading` joined "W O R K  E X P E R I E N C E" into "workexperience", which matched nothing.
- **Alternatives considered:** The compact lookup only (works for classification but loses the readable title).
- **Tradeoff accepted:** Letter-spaced headings with uniform spacing across word breaks get a title without spaces, although they are still classified.
- **Source:** made-now

### 2026-11-27 — Core is environment-agnostic; pdf.js is injected
- **Decision:** `app/src/core` imports no pdf.js and has no DOM types (checked by `tsconfig.core.json` with `lib: ["ES2023"]`, `types: []`). Callers pass the pdf.js module, which must match the structural `PdfjsLib` interface. The worker, the CLI and the tests all pass the legacy build (`pdfjs-dist/legacy/build/pdf.mjs`). In the worker, `legacy/build/pdf.worker.min.mjs` is imported and exposed as `globalThis.pdfjsWorker`, so pdf.js runs in the same thread (its "fake worker") with no nested worker and no script fetch. Documents are opened with `isEvalSupported: false`, `useWorkerFetch: false` and `disableFontFace: true`, and no font, CMap or wasm URLs. Core passes pdf.js a copy of the bytes and always destroys the loading task.
- **Why:** The pdf.js v6 modern build relies on very new built-ins (`Promise.try`, `Uint8Array.prototype.toHex` and `Map.prototype.getOrInsertComputed`), which many current browsers and Node 22 lack. It failed under Node even with the first two polyfilled. The legacy build polyfills them. The structural interface keeps core free of pdf.js imports and avoids nominal class-type clashes between builds. Leaving the URLs unset means pdf.js has nothing to fetch.
- **Alternatives considered:** The modern build in the browser (smaller, but breaks on browsers without those built-ins); a nested pdf.js worker from a URL (an extra fetch and `worker-src` complexity).
- **Tradeoff accepted:** The worker chunk is about 1.75 MB unminified. The fake-worker setup was checked under Node with the legacy build and with `fetch` stubbed to throw: it parsed `aligned.pdf` with 0 fetch attempts. No real browser has run the worker yet. Without CMap data, CJK text in some PDFs may not extract.
- **Source:** made-now

### 2026-11-27 — CSP as a build-time meta tag; source scan as the main no-network guard
- **Decision:** A Vite plugin (`apply: "build"`) injects a CSP meta tag containing `default-src 'self'`, `script-src 'self'`, `connect-src 'none'` and `worker-src 'self' blob:`. A Vitest test scans `app/src` (and `index.html`) for `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` and `EventSource`.
- **Why:** In dev mode, the meta CSP would block Vite's inline React-refresh preamble and the HMR websocket. A document's meta CSP does not govern a same-origin worker, which takes its policy from its own response headers.
- **Alternatives considered:** CSP via hosting headers (`vercel.json`); this is not added yet because the host is not fixed.
- **Tradeoff accepted:** The worker is covered by the source scan and the pdf.js options, not by CSP. The bundled pdf.js still contains fetch code paths (URL loading and font data) that our options never reach. Add a CSP response header when deploying.
- **Source:** made-now

### 2026-11-27 — Table detection deferred to the ATS phase
- **Decision:** Phase 2A records column count, gutter x, header/footer band line counts, image count and icon-font usage per page, but does not detect tables. The Python `in_table` handling (table words as reading-order barriers, never headings) is not ported yet.
- **Why:** pdf.js has no table finder, and a correct one (ruling lines from the operator list plus text alignment) belongs with the ATS checks that consume it.
- **Alternatives considered:** Porting pdfplumber's ruling-line table finder now (large, and out of the 2A scope).
- **Tradeoff accepted:** Table cells are read row by row as ordinary lines, and a table cell containing a vocabulary word could be taken as a heading.
- **Source:** made-now

### 2026-11-27 — Limits and errors for the TypeScript parser
- **Decision:** The limits are 10 MB and 5 pages. Typed `ParseError` codes with fixed messages are `empty` (0 bytes, or 0 pages), `not_pdf` (no `%PDF-` in the first 1024 bytes), `too_large`, `too_many_pages`, `encrypted` (pdf.js `PasswordException`) and `invalid_pdf` (any other pdf.js failure; its text is never passed through). A PDF with pages but no text is not an error; it gets the `no_text` warning.
- **Why:** The limit was raised from the Python version's 5 MB because parsing is local now, so no server resources are at stake. Size and magic bytes are checked before pdf.js sees the data.
- **Alternatives considered:** Rejecting every encrypted PDF as Python did (pdf.js opens owner-password-only PDFs fine, and those are common exports).
- **Tradeoff accepted:** PDFs encrypted only with an owner password are parsed, not rejected.
- **Source:** made-now

### 2026-11-27 — App toolchain: Vite, React, TypeScript 7 strict, Vitest, Biome, npm
- **Decision:** Use Vite 8, React 19, TypeScript 7 (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `moduleResolution: "bundler"`), Vitest 5 run with `--no-file-parallelism` and one worker, Biome 2 for lint and format, and tsx for the CLI.
- **Why:** These are the current stable versions. Biome replaces ESLint and Prettier with one fast, light binary, which matters on a low-RAM machine.
- **Alternatives considered:** ESLint + Prettier (more dependencies and more memory).
- **Tradeoff accepted:** Biome has fewer rules than the ESLint ecosystem. TypeScript 7 drops some legacy options.
- **Source:** made-now

### 2026-11-27 — Fixtures generated by a Python script reusing the reference factory
- **Decision:** `tools/make_fixtures.py`, run with `uv run --project reference/python`, writes the committed fixtures to `app/tests/fixtures/`. It reuses the three Phase 1 fixtures from `pdf_factory.py` and adds `positional_gaps.pdf` (every word and letter drawn separately, with no space characters in the content stream; this is asserted when the file is generated) and `aligned.pdf` (bold organisation plus right-aligned location, italic role plus right-aligned dates, a contact line in a font embedded as `FontAwesome`, which is reportlab's bundled Vera with its PostScript name renamed, and a small generated raster image to exercise image counting). It also writes small encrypted, six-page and blank fixtures. The over-size PDF is built inside the test instead of being committed.
- **Why:** The TypeScript tests then use the same synthetic resumes as the Python reference, and reportlab gives exact control over glyph placement.
- **Alternatives considered:** Generating PDFs in TypeScript with pdf-lib (an extra dependency, and the Phase 1 fixtures would have to be rewritten).
- **Tradeoff accepted:** Regenerating the fixtures needs the Python environment. The fixtures are committed binaries.
- **Source:** made-now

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
- **Superseded by:** Pivot to a browser-only TypeScript app; Python parser frozen as reference (still accurate for `reference/python/`)
- **Decision:** `/parse` takes the raw `Request`, streams the body with a byte cap, and feeds python-multipart's `MultipartParser` with callbacks that write into a `bytearray`.
- **Why:** Starlette's form parser (behind `UploadFile`/`request.form()`) spools file parts over 1 MB to a temporary file on disk, which breaks the in-memory-only privacy rule for files up to the 5 MB limit. Streaming also lets oversize uploads be rejected before they are fully read.
- **Alternatives considered:** `UploadFile` (writes to disk); raising Starlette's `spool_max_size` (global mutable class attribute, easy to regress); `await request.body()` (reads unbounded bodies into memory before checking size).
- **Tradeoff accepted:** The OpenAPI request schema is declared by hand (`openapi_extra`), and multipart handling is our code to maintain.
- **Source:** made-now

### 2026-11-27 — pdfplumber for PDF extraction
- **Superseded by:** Pivot to a browser-only TypeScript app; Python parser frozen as reference (still accurate for `reference/python/`)
- **Decision:** Use pdfplumber (on pdfminer.six) with `unicode_norm="NFKC"`, opened from `BytesIO`; never `repair=True`.
- **Why:** Gives per-word bounding boxes, font names and sizes, table finding and link annotations, pure Python, light on memory. `repair=True` shells out to ghostscript, which writes temp files.
- **Alternatives considered:** PyMuPDF (AGPL licence, conflicts with MIT distribution); pypdf (no reliable word geometry).
- **Tradeoff accepted:** Slower than PyMuPDF on large files; no OCR for scanned resumes.
- **Source:** made-now

### 2026-11-27 — Python 3.12 + uv, FastAPI, src layout
- **Superseded by:** Pivot to a browser-only TypeScript app; Python parser frozen as reference (still accurate for `reference/python/`)
- **Decision:** Backend is a uv-managed src-layout package `resume_lens`, Python pinned to 3.12 (`.python-version`, `requires-python <3.13`), FastAPI + uvicorn, ruff + pytest, reportlab only as a dev dependency for synthetic fixtures.
- **Why:** Required by the Phase 1 brief; src layout keeps tests honest about the installed package.
- **Alternatives considered:** None (specified).
- **Tradeoff accepted:** Starlette now warns that `httpx` with its TestClient is deprecated in favour of `httpx2`; httpx kept as specified.
- **Source:** made-now
