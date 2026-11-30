# eval

The labelled evaluation corpus and its results. The scorer lives in `app/eval/`.

```
cd app
npm run eval                                        # score every case, write eval/results/latest.*
npm run eval:init -- <file.pdf> <id> --private      # DRAFT case in eval/private/<id>/
npm run eval:init -- <file.pdf> <id>                # DRAFT case in eval/corpus/<id>/ (committed!)
```

Everything runs locally and in memory: PDFs are parsed with the same Node pdf.js setup as
`npm run parse`, and nothing is logged or sent anywhere.

## Rules

- **Real resumes are never committed.** Put them in `eval/private/` (gitignored), never in
  `eval/corpus/`. Always pass `--private` to `eval:init` for anything that is not synthetic or
  licensed for redistribution, because the default target is committed.
- **Test cases are never used to tune the parser.** Only cases with `"split": "dev"` may be
  inspected when a field fails. A `"split": "test"` case is scored and its failing field names are
  reported, but nobody opens its parser output to work out why or changes the parser because of
  it. Otherwise the test numbers stop meaning anything.
- **The parser is never changed just to raise a score.** A failure goes into
  [KNOWN_FAILURES.md](KNOWN_FAILURES.md) and is fixed, if at all, in a parser change of its own.
- **Gold labels change only when the source shows they are wrong** (the generator code, the
  template, or the document itself), never because the parser disagrees.

## Case layout

`eval/corpus/<id>/` (committed) and `eval/private/<id>/` (gitignored, same layout):

- `resume.pdf`
- `gold.json`: hand-written ground truth, independent of the parser.
- `meta.json`: `{ id, split: "dev" | "test", source: "synthetic" | "overleaf" | "word" | "gdocs" |
  "canva" | "real", generator or template, licence, attribution, redistributable, notes }`, plus
  `draft: true` for unchecked drafts. `id` must equal the folder name.

`gold.json` keys, all optional:

```json
{
  "name": "...", "email": "...", "phone": "+15550100199",
  "links": [{ "kind": "linkedin" }],
  "skills": ["..."],
  "experience": [{ "title": "...", "organization": "...", "start": "2021-01", "end": "present", "bulletCount": 2 }],
  "projects": [{ "title": "...", "technologies": ["..."], "bulletCount": 1 }],
  "education": [{ "institution": "...", "degree": "...", "field": "...", "start": "2015", "end": "2019" }],
  "sectionKinds": ["summary", "experience"]
}
```

An **omitted** key is not scored. An explicit **`null`** means the parser must output null, and
**`[]`** means it must output nothing. The same holds for the keys inside each entry.

## Labelling guidelines

Write labels from the document (or, for synthetic cases, from the generator source), never from
parser output.

- Text fields are written as they appear. Scoring case-folds, collapses whitespace and strips
  trailing `. , ; : ! ?`, so "Inc." and "Inc" match.
- Phone: digits only, with a leading `+` when the number is written with one.
- Dates: `YYYY-MM`, `YYYY` or `present`, the form the parser's `DateValue` uses.
- Skills: the flat list, each item as written in its list, with parentheses kept
  (`"PostgreSQL (with PostGIS, TimescaleDB)"` is one item). Group labels ("Languages:") and table
  header cells or proficiency levels are not skills.
- Links: one `{ kind }` per contact link in the header (`linkedin`, `github`, `portfolio`,
  `other`). An unlabelled personal domain is `other`. A `mailto:` is the email, not a link.
- Degree and field: `"B.Tech in Computer Science"` is degree `B.Tech`, field `Computer Science`;
  `"M.Sc Data Science"` is degree `M.Sc`, field `Data Science`; `"Class XII"` is degree
  `Class XII`, field `null`.
- Experience title: the role as written, including a bracketed suffix
  (`"Data Engineer (Contract)"`).
- `bulletCount`: one per bullet point; a wrapped continuation line is part of its bullet.
- `sectionKinds`: the titled sections only. The parser's untitled `header` section (name and
  contact block) is never scored.

## Drafts from `eval:init`

`eval:init` copies the PDF and writes a `gold.json` from the parser's own output, with
`draft: true` in `meta.json`. The scorer skips drafts and prints a reminder. A draft is only a
typing aid: a label copied from the parser agrees with the parser by construction, and a person
checking it tends to accept what is already there (confirmation bias), so its errors would score
as correct. Before removing `draft`, check every field against the document itself, fix the
metadata (split, source, licence, attribution, redistributable) and delete anything you cannot
confirm. `eval:init` refuses to overwrite an existing case.

## Metrics

Per field: `name`, `email`, `phone` (exact after normalisation); `links.kinds`, `skills`,
`sectionKinds` (set F1); for experience, projects and education, entry-count accuracy plus
per-field scores over entries matched by order when the counts agree (exact match, set F1 for
project technologies, exact `bulletCount`). When the counts differ, every gold field of that
section fails and the count error is reported. Every metric reports its n.

Output: `eval/results/latest.json` and `eval/results/latest.md`, with dev and test reported
separately. Private cases appear there only as aggregate numbers; the terminal lists their ids
and failing field names, never content.

## Seeded corpus

Nine synthetic cases copied byte for byte from `app/tests/fixtures/`, labelled from
`tools/make_fixtures.py` and `reference/python/tests/pdf_factory.py`. Test split: `swapped`,
`two_column`, `links`; the rest are dev. These fixtures were also used while the parser was
written, so even the test split is not truly unseen; real held-out cases are still needed.
