# resume-lens

A resume parser plus an ATS-parseability checker with job-description matching, evaluated on a
labelled resume set.

**Status:** Phase 4. The project is a browser-only TypeScript app with no server (static
hosting). Phase 2A added the restructure, the app scaffold, and layout-aware PDF extraction with
section splitting. Phase 2B added field extraction (name, contact, summary, skills, experience,
projects, education, publications, certifications), PDF link annotations, and fixes for
header/footer detection and Word bullet fonts. Phase 3A adds the evaluation corpus format, a
scorer (`npm run eval`) and a results report, seeded with nine synthetic cases; see
[`eval/README.md`](eval/README.md) and [`eval/results/latest.md`](eval/results/latest.md). Phase
3B hardens the scorer (unknown gold/meta keys make a case invalid; private results never reach
`eval/results/`), adds a gitignored local corpus of sixteen public resume templates
([`eval/LOCAL_CORPUS.md`](eval/LOCAL_CORPUS.md)) and a privacy policy
([`PRIVACY.md`](PRIVACY.md)). The corpora are small and synthetic or placeholder-only, so their
numbers are not a claim about real resumes. Phase 4 (parser 0.4.0-4) makes the parser
generalise beyond styled headings and bold entry headers: broader heading vocabulary,
typographic heading cues, entries without bold headers, name selection, emoji handling (new
warning `emoji_glyphs`) and small extraction fixes, driven only by the dev failures in
[`eval/KNOWN_FAILURES.md`](eval/KNOWN_FAILURES.md). `npm run eval -- --dev-only` scores only dev
cases. Phase 3C adds a seeded synthetic resume generator (`tools/gen_resumes.py`, `npm run eval:gen`;
eight layout families, split frozen in [`eval/generated_split.md`](eval/generated_split.md)) and the
`gen.dev` / `gen.test` eval groups with a per-axis breakdown; the parser is unchanged. ATS checks,
job-description matching and UI work come later.

## Layout

- `app/`: Vite + React + TypeScript app.
  - `src/core/`: the parser. Pure TypeScript with no DOM access. It runs in the browser (inside a
    Web Worker) and in Node (CLI, tests). It uses [pdf.js](https://github.com/mozilla/pdf.js)
    (`pdfjs-dist`, Apache-2.0) to read words with positions and real font names. It decides word
    breaks from horizontal gaps rather than space glyphs, works out reading order for one- and
    two-column pages, splits each line into left and right segments, flags icon-font glyphs,
    reads link annotations, records per-page layout signals and splits the document into
    sections.
  - `src/core/fields/`: field extraction from the sections (pure functions). Anything uncertain
    is left null or empty and reported as a warning with a fixed message.
  - `src/worker/parse.worker.ts`: a thin Web Worker wrapper around core.
  - `src/ui/`: a bare development page (choose a PDF, see the JSON and the warnings).
  - `scripts/parse.ts`: a Node CLI that prints a JSON summary of the parse result (`--full` for
    everything).
  - `tests/`: Vitest tests and synthetic PDF fixtures.
- `reference/python/`: the Phase 1 Python parser and FastAPI service. **Frozen.** It is kept as a
  behavioural reference for the port, and it is not developed further. See
  [`reference/python/KNOWN_ISSUES.md`](reference/python/KNOWN_ISSUES.md) for the failures the
  TypeScript port must beat.
- `tools/gen_resumes.py`: seeded generator for the gitignored `eval/generated/` corpus.
- `tools/make_fixtures.py`: writes the synthetic test PDFs into `app/tests/fixtures/`.
- `app/eval/`: the evaluation scorer (`npm run eval`) and draft-case helper (`npm run eval:init`).
- `eval/`: the labelled corpus (`corpus/`, plus the gitignored `local-only/` for templates that
  may not be redistributed and `private/` for real resumes), results and known failures. See [`eval/README.md`](eval/README.md).
- `docs/`: placeholder.

See `flow.md` for the execution flow and `decisions.md` for the decision log.

## Privacy

Resumes never leave the device. The app has no server. Parsing happens in a Web Worker in the
browser, and the app makes no network calls: no analytics, no external fonts or CDNs, and no
storage of resume content. Several layers back this up:

- A test (`app/tests/no-network.test.ts`) fails if app source code uses `fetch(`,
  `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`.
- The production build carries a Content-Security-Policy with `connect-src 'none'`.
- pdf.js is configured never to fetch anything: no worker fetch, and no standard-font, CMap or
  wasm URLs.

Parser warnings carry fixed messages only, never resume text. The full policy, including how
evaluation data is handled, is in [`PRIVACY.md`](PRIVACY.md).

## Running the app

Requires Node 22.13 or newer.

```bash
cd app
npm install
npm run dev                         # dev page at http://localhost:5173 (no CSP in dev mode)
npm run typecheck                   # core (no DOM types) + app
npm run lint                        # Biome
npx vitest run --no-file-parallelism
npm run build                       # static site in app/dist (CSP injected)
npm run parse -- tests/fixtures/aligned.pdf          # summary JSON on stdout, writes nothing
npm run parse -- tests/fixtures/aligned.pdf --full   # full result, including words and lines
npm run eval                        # score eval/corpus (and eval/private), write eval/results/latest.*
npm run eval -- --dev-only          # dev cases only, no test numbers, writes nothing
```

Limits: 10 MB, 5 pages, must start with `%PDF-`, no password-protected PDFs.

To regenerate the fixtures (fake data only):

```bash
uv run --project reference/python python tools/make_fixtures.py               # all fixtures
uv run --project reference/python python tools/make_fixtures.py dense.pdf     # only these
```

## Running the Python reference

```bash
cd reference/python
uv sync
uv run pytest -q
```

## Inspiration

The idea for this project was inspired by
[deepakpadhi986/AI-Resume-Analyzer](https://github.com/deepakpadhi986/AI-Resume-Analyzer).
It is credited as inspiration only. No code from it is reused here.

## License

MIT. See [LICENSE](LICENSE).
