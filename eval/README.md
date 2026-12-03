# eval

The labelled evaluation corpus and its results. The scorer lives in `app/eval/`.

```
cd app
npm run eval                                        # score every case, write eval/results/latest.*
npm run eval -- --dev-only                          # dev cases only: no test numbers, writes nothing
npm run eval:gen                                    # (re)write eval/generated/ (gitignored) via uv + reportlab
npm run eval:init -- <file.pdf> <id> --private      # DRAFT case in eval/private/<id>/
npm run eval:init -- <file.pdf> <id>                # DRAFT case in eval/corpus/<id>/ (committed!)
```

Everything runs locally and in memory: PDFs are parsed with the same Node pdf.js setup as
`npm run parse`, and nothing is logged or sent anywhere. See also [PRIVACY.md](../PRIVACY.md).

## Corpus policy: three roots

| root | committed? | holds | reported in eval/results/ |
|---|---|---|---|
| `eval/corpus/<id>/` | yes | synthetic cases, redistributable | yes, as `corpus.dev` / `corpus.test` |
| `eval/local-only/<id>/` | no (gitignored) | public templates that may not be redistributed ([LOCAL_CORPUS.md](LOCAL_CORPUS.md)) | yes, as `local.dev` / `local.test`, with ids and failing field names |
| `eval/private/<id>/` | no (gitignored) | real resumes, only with the owner's written consent | never; aggregates and failing field names go to the terminal only |

What is committed: the scorer, the synthetic corpus, the results files, KNOWN_FAILURES.md and
LOCAL_CORPUS.md (a description of the local corpus). What is not: every PDF, gold.json and
meta.json under `eval/local-only/` and `eval/private/`.

Reproducibility caveat: the `local` numbers in `eval/results/latest.*` can only be reproduced by
someone who re-collects the same templates from their original pages and labels them the same
way. In a fresh clone `eval/local-only/` is absent, those columns are empty, and the dev-split
regression test only compares the cases that are present.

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

`eval/corpus/<id>/` (committed), `eval/local-only/<id>/` and `eval/private/<id>/` (both
gitignored), all with the same layout:

- `resume.pdf`
- `gold.json`: hand-written ground truth, independent of the parser.
- `meta.json`: `{ id, split: "dev" | "test", source: "synthetic" | "overleaf" | "word" | "gdocs" |
  "canva" | "real", generator or template, licence, attribution, redistributable, notes }`, plus
  `draft: true` for unchecked drafts. `id` must equal the folder name.

An unknown key in `meta.json` or `gold.json` (top level or inside an entry, e.g. a misspelt
`"titel"`) makes the case invalid. Invalid cases are skipped, never silently scored, and
`npm run eval` prints the error naming the key.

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
  contact block) is never scored. A titled section that fits no kind (e.g. "Additional
  Information", "Contact", "Affiliations") is `other`; a heading outside the parser's vocabulary
  still gets the kind its content has ("Recent Work Experience" is `experience`).
- Skills: every item of a section whose kind is `skills`, including rows such as "Languages:" or
  "Interests:" inside it; only the group labels are dropped. A comma list on one line is split
  into items. A separate "Languages" section is `languages`, not skills.
- Name: as written, without icons and without post-nominal credentials ("Jane Example Ph.D." is
  `Jane Example`).
- Icons (emoji, icon-font glyphs) are never part of a value.
- When a converter has dropped the bullet markers but each achievement is still its own line,
  each line counts as one bullet. When it is unclear what a bullet is (nested sub-items,
  placeholder "Line N" text), omit `bulletCount`.
- Placeholder text: write it as it appears when it could be a real value ("Your Name",
  "email@example.com"); omit the key when it cannot ("Year", "MM YYYY", "xxx", masked numbers
  like `555-3***`, "Your Degree and Course name"). Use `[]` / `null` only when the document
  truly has none.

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

Output: `eval/results/latest.json` and `eval/results/latest.md`, with `corpus` and `local`
each reported as separate dev and test columns. Private cases never appear there, not even as
aggregates: the terminal prints their aggregates, ids and failing field names, never content.
A test (`app/tests/eval.test.ts`) runs the scorer on a temporary private case and checks that
nothing about it reaches the result files.

## Seeded corpus

Nine synthetic cases copied byte for byte from `app/tests/fixtures/`, labelled from
`tools/make_fixtures.py` and `reference/python/tests/pdf_factory.py`. Test split: `swapped`,
`two_column`, `links`; the rest are dev. These fixtures were also used while the parser was
written, so even the test split is not truly unseen; real held-out cases are still needed.

## Generated corpus (`gen.dev`, `gen.test`)

`npm run eval:gen` (seed 1, 12 per family) runs `tools/gen_resumes.py` and writes 96 cases to the
gitignored `eval/generated/`; the generator is the committed artifact. Eight layout families vary
columns, heading style and rule, entry header style and name placement (fixed per family) and date
format, "Present" word, bullet glyph, heading synonyms (some outside the parser's vocabulary),
section order and missing sections, icons, page count, entries without bullets (per case); every
case records them in `meta.json` `axes`. The dev/test split is by whole family and frozen in
[`generated_split.md`](generated_split.md). `--dev-only` prints `gen.dev` and a per-axis
breakdown and never touches `gen.test`; the breakdown goes into `results/` only on the full run,
for `gen.dev` only. Generated cases are reported in aggregate, never per line, and are not listed
in KNOWN_FAILURES.md.

Limitations: gold and layouts come from the same author as the parser's assumptions (text-based
PDFs from one producer, reportlab; typical English résumé sections; entries drawn from the same
templates; no scans, no non-Latin text, no real-world font quirks); a few bullets within a case
may repeat; structural axes are fixed per family, so e.g. `heading_style` and `heading_rule`
rows can coincide. Scores describe these cases, not real resumes.

## Local corpus

Sixteen public templates (five Word, eleven Overleaf LaTeX), described in
[LOCAL_CORPUS.md](LOCAL_CORPUS.md). Labels were written from each PDF's text and page images.
Only dev cases were inspected when a field failed; test cases are scored by field name only.
