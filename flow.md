# Flow

## Entry points

| Entry | File | What starts |
|---|---|---|
| Dev page | `app/index.html` -> `app/src/ui/main.tsx` -> `ui/App.tsx:App` | `npm run dev` / built static site (`npm run build`) |
| Parse worker | `app/src/worker/parse.worker.ts` (`self.onmessage`) | created by `App` with `new Worker(new URL(...), { type: "module" })` |
| Library | `app/src/core/parse.ts:parsePdf(bytes, pdfjs)` | bytes -> `ParsedDocument`; caller injects pdf.js |
| CLI | `app/scripts/parse.ts:main` | `npm run parse -- <file.pdf> [--full]` (tsx, legacy pdf.js build, JSON summary on stdout; `--full` for the whole result) |
| Eval scorer | `app/eval/score.ts` (script guard -> `runEval`) | `npm run eval` (scores `eval/corpus/` and the gitignored `eval/local-only/` and `eval/private/`; writes `eval/results/latest.json` and `latest.md`) |
| Generator | `tools/gen_resumes.py:main` | `npm run eval:gen` (`make_case` -> `make_content` / `render` / `build_gold` per case; writes `eval/generated/<family>-NN/{resume.pdf,gold.json,meta.json}`) |
| Eval draft | `app/eval/init.ts:main` | `npm run eval:init -- <file.pdf> <id> [--private]` (writes a draft case from parser output) |
| Tests | `app/tests/*.test.ts` | `npx vitest run --no-file-parallelism` (fixtures in `app/tests/fixtures/`) |
| Fixture generator | `tools/make_fixtures.py:main` | `uv run --project reference/python python tools/make_fixtures.py [name.pdf ...]` (only the named fixtures when names are given) |
| Frozen reference | `reference/python/` | `uv run pytest -q` (see "Python reference" below) |

No server, no background jobs.

## Browser: choose a file -> result

1. `ui/main.tsx` renders `App`. On mount, `App` creates the module worker `worker/parse.worker.ts`.
2. Importing the worker module loads `pdfjs-dist/legacy/build/pdf.mjs` and `pdfjs-dist/legacy/build/pdf.worker.min.mjs`, and sets `globalThis.pdfjsWorker`. pdf.js then runs its worker code in this same thread, with no nested worker.
3. `App.onFile` reads the chosen `File` into a `Uint8Array` with `file.arrayBuffer()`. It posts `{ id, bytes }` and transfers the buffer.
4. The worker calls `core/parse.ts:parsePdf(bytes, pdfjs)` and posts `{ ok: true, result }` or `{ ok: false, code, message }`. The message is fixed text from `ParseError`, or a generic message for unexpected failures.
5. `App` ignores stale responses (by `id`) and renders the warnings and the JSON.

## CLI

`scripts/parse.ts:main` points `console.log` at stderr, then parses its arguments (one file, optional `--full`; anything else prints the usage and exits with 2). It dynamically imports `pdfjs-dist/legacy/build/pdf.mjs` and `src/core/index`, reads the file into memory with `readFile`, and calls `parsePdf`. By default it writes a summary to stdout: `{ resume, warnings, sections: [{ kind, title, lineCount }], layout }`, with no words or lines. With `--full` it writes the whole `ParsedDocument`. Errors go to stderr as `error: <code>: <fixed message>` with exit code 1. Nothing is written to disk.

## Evaluation

`eval/score.ts` runs only when executed as a script (`import.meta.url` equals `process.argv[1]`, so tests can import it): it points `console.log` at stderr and calls `runEval({ corpus: CORPUS_DIR, local: LOCAL_DIR, generated: GENERATED_DIR, private: PRIVATE_DIR, results: RESULTS_DIR }, { devOnly })` (`devOnly` is true with `--dev-only`: after `loadCases`, `score.ts:devOnlySummary` evaluates only dev cases, returns their metrics and failing fields, and nothing is written), which:

1. `eval/corpus.ts:loadCases(dir, root)` for the roots `"corpus"`, `"local"`, `"generated"` (optional dir) and `"private"`: one case per folder (`meta.json`, `gold.json`, `resume.pdf`). Drafts (`draft: true`) are skipped; `scoring.ts:validateCase` rejects unknown keys in `meta.json` / `gold.json` (top level and inside entries), a wrong `id` or `split`, and a missing PDF, and those cases are skipped as invalid with an error naming the key. A missing root (e.g. `eval/local-only/` in a fresh clone) yields no cases. Paths come from `import.meta.url`, so the script works from any directory.
2. Per case, `eval/corpus.ts:evaluateCase`: reads the PDF into memory, calls `core/parse.ts:parsePdf` with the legacy pdf.js build (for private cases all `console` output is silenced during the parse), then `eval/scoring.ts:scoreCase(gold, doc)`. A `ParseError` is recorded and the case is scored against an empty result.
3. `scoring.ts:scoreCase` -> `normalizeText` / `normalizePhone` (exact fields), `setF1` (link kinds, skills, section kinds without `header`), `matchEntries` (experience, projects, education: count, then per-field by order) -> `Observation[]` and `CountError[]`.
4. `scoring.ts:aggregate` per column (`corpus.dev`, `corpus.test`, `local.dev`, `local.test`) and `scoring.ts:failures` per case. `runEval` writes `eval/results/latest.json` and `latest.md` from corpus and local cases only, then returns the terminal lines: the four columns, the private aggregates (`private.dev`, `private.test`), failing field names per case and skipped cases. Private cases never reach the result files. Generated cases add columns `gen.dev` / `gen.test` (only when `eval/generated/` exists) and `axes.ts:axisBreakdown` / `axisTable` for the `gen.dev` per-axis table (printed by `--dev-only`, written to `latest.md` / `latest.json` `genDevAxes` on the full run); generated cases get no per-case lines. `tests/gen.test.ts` covers the split rule, generator determinism and `--dev-only` output.

`eval/init.ts:main` checks its arguments and that the case does not exist, silences `console`, parses the PDF, and writes `resume.pdf`, `scoring.ts:draftGold(doc)` as `gold.json`, and `meta.json` with `draft: true`.

`tests/generalise.test.ts` holds one regression test per Phase 4 rule, using only the synthetic fixtures `plain_entries.pdf`, `header_page.pdf` and `centred_headings.pdf` (also corpus dev cases). `tests/eval.test.ts` unit-tests `scoring.ts`, `validateCase` and `loadCases`; runs `runEval` on temporary directories holding one private case and checks that nothing about it reaches the result files; and runs `evaluateCase` on every dev case present on disk in `eval/corpus/` and `eval/local-only/`, comparing the failures with `eval/KNOWN_FAILURES.md` (lines for absent cases are ignored).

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
    D --> H[layout.ts:clusterRows -> words.ts:wordsFromRow -> words.ts:splitEmoji]
    D --> I[layout.ts:orderPage]
    I --> J[layout.ts:findGutter]
    I --> K[layout.ts:buildLine -> segmentsOf]
    D --> N[extract.ts:linkAnnotations]
    C --> O[extract.ts:finishLayout -> layout.ts:markBands]
    A --> L[sections.ts:splitSections -> contextsOf -> headingKind]
    A --> P[fields/index.ts:extractResume]
    P --> P1[name / contact / summary / skills]
    P --> P2[experience / projects via fields/entries.ts:groupEntries]
    P --> P3[education / publications / certifications]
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
      - per text item: `extract.ts:fontInfo` (from `commonObjs.get`, then `words.ts:stripSubsetPrefix`, `isBoldFontName`, `isItalicFontName`, `isIconFontName`, `isBulletFontName`). Bullet fonts (Symbol, Wingdings, ZapfDingbats) go through `words.ts:bulletFontText` (single glyphs become "•"); other fonts go through `words.ts:cleanText` (private-use code points become a bullet in non-icon fonts). Then `words.ts:splitItem` (whitespace splits, proportional x positions). A whitespace-only item sets `spaceBefore` on the next fragment, and rotated items are skipped.
      - `layout.ts:clusterRows(fragments)` -> `words.ts:wordsFromRow` then `words.ts:splitEmoji` (emoji in ordinary text become their own `iconFont` words; `isEmojiWord` separates them from icon-font glyphs when counting `emojiGlyphCount`) (`isBreak`: icon or bullet-font boundary, in-item whitespace, a pdf.js space marker with gap >= `SPACED_GAP_FACTOR` × size, or gap >= `WORD_GAP_FACTOR` × size; `isOverprint` handles fake bold) -> `toWord`
      - `layout.ts:orderPage(words, width, page)`
        - `layout.ts:findGutter` -> `clusterRows`, `runs`
        - one column: `linesFromWords` -> `buildLine`; two columns: `orderWithGutter` (spanning rows act as barriers, then left before right) -> `buildLine`
        - `buildLine` -> `segmentsOf` (wide gaps, per-segment bold/italic)
      - `page.getAnnotations()` -> `extract.ts:linkAnnotations` (Link subtype, http(s)/mailto only, rect flipped to top-left, label from `labelUnder`). Read in memory; nothing is fetched.
      - per-page `PageLayout`, including `linePitch` (`layout.ts:linePitch`) and `iconFont` (glyph count and font names only); then `page.cleanup()`
    - `extract.ts:finishLayout(pages)` -> `layout.ts:markBands` (rule (a): outer 8% plus a gap above 2.5 × line pitch, via `rowsByTop` and `isolatedEdge`; rule (b): digit-normalised text repeated within 3 pt on 2 or more pages; then page-number artifacts), then the per-page band counts
  - `sections.ts:splitSections(lines)` -> `bodyTypography`, `contextsOf` (per page and column: previous and next line, median pitch, column extent), then per line `headingKind(line, typo, ctx)` -> `headingText` (letter-spacing from geometry), `matchHeading` -> `canonical` (singular words, qualifiers removed; compound headings by parts; compact lookup for letter-spaced text), typographic cues `isIsolated`, `isCentred`, `isRuleLine` (rule lines are skipped and belong to no section), `isIconLed`
  - `fields/index.ts:extractResume({ lines, sections, links, firstPageHeight })` (section lines via `linesOf`; lines of `other` sections titled Contact / Links / Social are added to the header lines for contact extraction)
    - `fields/name.ts:extractName` (largest line in the top 25% of page 1, else the first plausible line -> `nameOf` -> `cleanName` (leading symbols, `stripCredentials`), `looksLikeName` (uses `sections.ts:classifyHeading`), `headsContactBlock`)
    - `fields/contact.ts:extractContact(headerLines, allLines, links)` -> `findEmail`, `findPhone` (per line, digits plus a leading "+"), annotations overlapping header lines -> `classifyLink`, `findTextUrls`; `mailto:` is an email fallback
    - `fields/lists.ts:extractSummary` -> `fields/text.ts:bulletItems(joinPlain)`
    - `fields/skills.ts:extractSkills` -> `splitLabel`, `tabularLabel`, column-aware continuation of bullet parts, `splitSkillItems` (drops separators and category nouns) -> `fields/text.ts:splitTopLevel`
    - `fields/experience.ts:extractExperience` -> `fields/entries.ts:geometryOf` (right edge from right-aligned segments), `groupEntries` (`isHeaderLine` -> `isBoldLed`, `rightSegment`; `isCompanionLine`, `isSubHeader`; entries without bold headers via `hasDateCue`, `startsUnmarked` (gap above, `ENTRY_GAP_RATIO`), `sameColumns` and `headerSpan` up to a standalone date line; plain lines before the first marked bullet go to `Block.lead`) -> `buildExperienceEntry` -> `readHeader` (strict comma split; `leftText`, `headerParts`, `partStyles`, `fields/dates.ts:parseDateRange` / `parseAnyDate`) -> `pickPair` (first part of each header line) -> `entries.ts:decide(style, pairing, keywordVote[Pair])`
    - `fields/projects.ts:extractProjects` -> `groupEntries` (plus tech-label companion lines) -> `buildProjectEntry` -> `splitTitle` (per-word bold run, balanced brackets, split only at "|"; one-line table rows read title | technologies | description), `fields/skills.ts:splitSkillItems`
    - `fields/education.ts:extractEducation` (bullets and their continuations become notes; a combined "Institution — Degree" line keeps later degree lines) -> `readLine` (`parseScore`, dates, `headerParts`, vocabulary, `partStyles`) -> `splitDegree`
    - `fields/lists.ts:extractList` (publications, certifications) -> `bulletItems`, `dateOf`
    - returns warning codes `no_name`, `no_contact`, `no_experience_section`, `experience_header_ambiguous`
  - `parse.ts:buildWarnings(pages, sections, fieldWarnings)` -> `missingSpacesSuspected`. The codes are `no_text` (returned alone), `no_headings`, `icon_font_glyphs`, `emoji_glyphs`, `missing_spaces_suspected` and the field codes, de-duplicated and all with fixed messages.

## Python reference (frozen)

`reference/python/` holds the Phase 1 FastAPI service and parser, unchanged apart from `KNOWN_ISSUES.md`. Its flow is as before: `api/app.py:parse` -> `api/upload.py:read_pdf_part` -> `parsing/pipeline.py:parse_pdf_bytes` -> `extract.py:extract_document` -> `sections.py:split_sections` -> `fields.py` extractors. `tools/make_fixtures.py` imports `reference/python/tests/pdf_factory.py` to reuse its fixture builders.
