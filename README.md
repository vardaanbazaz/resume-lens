# resume-lens

A resume parser plus an ATS-parseability checker with job-description matching, evaluated on a
labelled resume set.

**Status:** Phase 1 in progress (repo scaffold and backend PDF parser).

## What Phase 1 contains

- `backend/`: a Python 3.12 package (`resume_lens`, managed with [uv](https://docs.astral.sh/uv/)).
  - A rule-based, deterministic PDF parser built on `pdfplumber`. It extracts words and lines with
    bounding boxes and font information, works out reading order for one- and two-column layouts,
    splits the resume into sections, and extracts fields (name, email, phone, links, skills,
    education, experience, projects).
  - A FastAPI service with `GET /health` and `POST /parse`.
- `eval/`: planned layout of the labelled evaluation set (no data yet).
- `docs/`: placeholder.

## Planned features (later phases)

- ATS-parseability checks driven by the layout signals recorded in Phase 1 (columns, tables, text in
  header and footer zones, scanned pages).
- Job-description matching.
- Evaluation of the parser against a labelled resume set.
- A web frontend.

## Privacy

Resumes are processed in memory only. Uploads are never written to disk, and resume text and
extracted fields are never logged. Logs contain only sizes, page counts and timings.

## Running the backend

```bash
cd backend
uv sync
uv run pytest -q                 # tests
uv run ruff check                # lint
uv run uvicorn resume_lens.api.app:app --host 127.0.0.1 --port 8000 --no-access-log   # dev server
```

The same commands are available as `make test`, `make lint` and `make dev` inside `backend/`.

Configuration (environment variables):

| Variable | Default | Meaning |
|---|---|---|
| `RESUME_LENS_CORS_ORIGINS` | unset: any `localhost` / `127.0.0.1` port | Comma-separated list of allowed origins. `*` is rejected. |

Example:

```bash
curl -s http://127.0.0.1:8000/health
curl -s -F "file=@resume.pdf;type=application/pdf" http://127.0.0.1:8000/parse
```

Limits on `/parse`: 5 MB, 5 pages, must start with `%PDF-`, no encrypted PDFs.

## Inspiration

The idea for this project was inspired by
[deepakpadhi986/AI-Resume-Analyzer](https://github.com/deepakpadhi986/AI-Resume-Analyzer).
It is credited as inspiration only. No code from it is reused here.

## License

MIT. See [LICENSE](LICENSE).
