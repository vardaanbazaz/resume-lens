# eval

Planned home of the labelled evaluation set and the scripts that score the parser against it.

**Real resumes must never be committed.** `eval/data/raw/` is gitignored; keep any real documents
there (or outside the repo) and commit only synthetic or fully anonymised material.

Planned layout:

```
eval/
  data/
    raw/            # real PDFs, local only, gitignored
    synthetic/      # generated PDFs that are safe to commit
    labels/         # one JSON file per resume with the expected ParsedResume fields
  scripts/          # scoring scripts (per-field precision/recall, section accuracy)
  results/          # metrics summaries (no resume content)
```

Labels will follow the `ParsedResume` schema in `backend/src/resume_lens/parsing/models.py`.
Nothing here is implemented in Phase 1.
