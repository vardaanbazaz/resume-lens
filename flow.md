# Flow

## Entry points

| Entry | File | What starts |
|---|---|---|
| Dev page | `app/index.html` -> `app/src/ui/main.tsx` -> `ui/App.tsx:App` | `npm run dev` / built static site (`npm run build`) |
| Parse worker | `app/src/worker/parse.worker.ts` (`self.onmessage`) | created by `App` with `new Worker(new URL(...), { type: "module" })` |
| Library | `app/src/core/parse.ts:parsePdf(bytes, pdfjs)` | bytes -> `ParsedDocument`; caller injects pdf.js |
| CLI | `app/scripts/parse.ts:main` | `npm run parse -- <file.pdf>` (tsx, legacy pdf.js build, JSON on stdout) |
| Tests | `app/tests/*.test.ts` | `npx vitest run --no-file-parallelism` (fixtures in `app/tests/fixtures/`) |
| Fixture generator | `tools/make_fixtures.py:main` | `uv run --project reference/python python tools/make_fixtures.py` |
| Frozen reference | `reference/python/` | `uv run pytest -q` (see "Python reference" below) |

No server, no background jobs.

## Browser: choose a file -> result

1. `ui/main.tsx` renders `App`. On mount, `App` creates the module worker `worker/parse.worker.ts`.
2. Importing the worker module loads `pdfjs-dist/legacy/build/pdf.mjs` and `pdfjs-dist/legacy/build/pdf.worker.min.mjs`, and sets `globalThis.pdfjsWorker`. pdf.js then runs its worker code in this same thread, with no nested worker.
3. `App.onFile` reads the chosen `File` into a `Uint8Array` with `file.arrayBuffer()`. It posts `{ id, bytes }` and transfers the buffer.
4. The worker calls `core/parse.ts:parsePdf(bytes, pdfjs)` and posts `{ ok: true, result }` or `{ ok: false, code, message }`. The message is fixed text from `ParseError`, or a generic message for unexpected failures.
5. `App` ignores stale responses (by `id`) and renders the warnings and the JSON.

## CLI

`scripts/parse.ts:main` points `console.log` at stderr, then dynamically imports `pdfjs-dist/legacy/build/pdf.mjs` and `src/core/index`. It reads the file into memory with `readFile`, calls `parsePdf`, and writes the JSON to stdout. Errors go to stderr as `error: <code>: <fixed message>` with exit code 1. Nothing is written to disk.

## Core pipeline

```mermaid
flowchart TD
    A[parse.ts:parsePdf] --> B[parse.ts:checkBytes]
    B -->|empty / too_large / not_pdf| X[ParseError]
    A --> C[extract.ts:extractDocument]
    C -->|PasswordException / other / pages| X
    C --> D[extract.ts:extractPage per page]
    D --> E[page.getOperatorList -> commonObjs fonts, image ops]
    D --> F[page.getTextContent]
    D --> G[words.ts:splitItem -> fragments]
    D --> H[layout.ts:clusterRows -> words.ts:wordsFromRow]
    D --> I[layout.ts:orderPage]
    I --> J[layout.ts:findGutter]
    I --> K[layout.ts:buildLine -> segmentsOf]
    A --> L[sections.ts:splitSections]
    A --> M[parse.ts:buildWarnings]
```

## Call graph

- `core/parse.ts:parsePdf`
  - `parse.ts:checkBytes`: `empty` (0 bytes), `too_large` (> `errors.ts:MAX_BYTES`), then `extract.ts:hasPdfMagic` (`not_pdf`)
  - `extract.ts:extractDocument(bytes, pdfjs, MAX_PAGES)`
    - `pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, useWorkerFetch: false, fontExtraProperties: true, disableFontFace: true, ... })`. `PasswordException` gives `encrypted`, any other failure gives `invalid_pdf`, and a bad page count gives `empty` or `too_many_pages`. The loading task is always destroyed (`finally`).
    - `extract.ts:extractPage(page, n, pdfjs.OPS)`, per page:
      - `page.getOperatorList()`: populates `page.commonObjs` with font objects. `extract.ts:imageCount` counts image paint ops.
      - `page.getTextContent()`
      - per text item: `extract.ts:fontInfo` (from `commonObjs.get`, then `words.ts:stripSubsetPrefix`, `isBoldFontName`, `isItalicFontName`, `isIconFontName`), `words.ts:cleanText` (private-use code points become a bullet in non-icon fonts), `words.ts:splitItem` (whitespace splits, proportional x positions). A whitespace-only item sets `spaceBefore` on the next fragment, and rotated items are skipped.
      - `layout.ts:clusterRows(fragments)` -> `words.ts:wordsFromRow` (`isBreak`: icon boundary, in-item whitespace, a pdf.js space marker with gap >= `SPACED_GAP_FACTOR` × size, or gap >= `WORD_GAP_FACTOR` × size; `isOverprint` handles fake bold) -> `toWord`
      - `layout.ts:orderPage`
        - `layout.ts:findGutter` -> `clusterRows`, `runs`
        - one column: `linesFromWords` -> `buildLine`; two columns: `orderWithGutter` (spanning rows act as barriers, then left before right) -> `buildLine`
        - `buildLine` -> `segmentsOf` (wide gaps, per-segment bold/italic)
        - header/footer band flags, page-number artifacts
      - per-page `PageLayout`, including `iconFont` (glyph count and font names only); then `page.cleanup()`
  - `sections.ts:splitSections(lines)` -> `bodyTypography`, `headingKind` -> `headingText` (letter-spacing from geometry), `classifyHeading` -> `normalizeHeading` (compact lookup as fallback)
  - `parse.ts:buildWarnings` -> `missingSpacesSuspected`. The codes are `no_text`, `no_headings`, `icon_font_glyphs` and `missing_spaces_suspected`, all with fixed messages.

## Python reference (frozen)

`reference/python/` holds the Phase 1 FastAPI service and parser, unchanged apart from `KNOWN_ISSUES.md`. Its flow is as before: `api/app.py:parse` -> `api/upload.py:read_pdf_part` -> `parsing/pipeline.py:parse_pdf_bytes` -> `extract.py:extract_document` -> `sections.py:split_sections` -> `fields.py` extractors. `tools/make_fixtures.py` imports `reference/python/tests/pdf_factory.py` to reuse its fixture builders.
