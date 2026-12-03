# Known failures

Parser failures found by `npm run eval`. They are recorded here and left alone: the parser is
never changed just to raise a score. Fix them in a parser change of their own.

Format (read by `app/tests/eval.test.ts`): one line per failing field, exactly
``- `<case id>` `<field>`: <note>``. For dev cases, the test requires the set of failing
(case, field) pairs to match this list exactly, so both a fix and a new regression turn it red.
Only cases present on disk are compared: lines for `local` cases are informational when
eval/local-only/ is absent (it is gitignored, so other clones do not have it). Test-split lines
are informational only; per eval/README.md, test cases are not inspected, so their notes give no
diagnosis.

## Corpus, dev split

None at parser version `0.4.0-4`.

## Corpus, test split (not inspected)

- `swapped` `experience[2].title`: fails (not inspected; test split).
- `swapped` `experience[2].organization`: fails (not inspected; test split).
- `two_column` `education[0].degree`: fails (not inspected; test split).
- `two_column` `education[0].field`: fails (not inspected; test split).

## Local, dev split (eval/local-only/, inspected)

- `tpl-zlad` `skills`: 'LaTeX' is extracted as 'ALTEX' (the logo's raised letter comes out of order); a fix would need a rule tied to that logo's glyph layout, so it is left.

## Local, test split (eval/local-only/, not inspected)

- `tpl-harvard` `experience.count`: fails (not inspected; test split).
- `tpl-harvard` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-harvard` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-harvard` `education.count`: fails (not inspected; test split).
- `tpl-iiitg` `links.kinds`: fails (not inspected; test split).
- `tpl-iiitg` `sectionKinds`: fails (not inspected; test split).
- `tpl-iiitg` `experience.count`: fails (not inspected; test split).
- `tpl-iiitg` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-iiitg` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-iiitg` `projects.count`: fails (not inspected; test split).
- `tpl-iiitg` `projects[0].bulletCount`: fails (not inspected; test split).
- `tpl-iiitg` `projects[1].bulletCount`: fails (not inspected; test split).
- `tpl-iiitg` `education.count`: fails (not inspected; test split).
- `tpl-iiitg` `education[0].institution`: fails (not inspected; test split).
- `tpl-mbzuai` `sectionKinds`: fails (not inspected; test split).
- `tpl-mbzuai` `education.count`: fails (not inspected; test split).
- `tpl-mbzuai` `education[0].degree`: fails (not inspected; test split).
- `tpl-mbzuai` `education[0].field`: fails (not inspected; test split).
- `tpl-mbzuai` `education[0].start`: fails (not inspected; test split).
- `tpl-mbzuai` `education[0].end`: fails (not inspected; test split).
- `tpl-mbzuai` `education[1].degree`: fails (not inspected; test split).
- `tpl-mbzuai` `education[1].field`: fails (not inspected; test split).
- `tpl-mbzuai` `education[1].start`: fails (not inspected; test split).
- `tpl-mbzuai` `education[1].end`: fails (not inspected; test split).
- `tpl-nitw` `links.kinds`: fails (not inspected; test split).
- `tpl-nitw` `sectionKinds`: fails (not inspected; test split).
- `tpl-nitw` `experience.count`: fails (not inspected; test split).
- `tpl-nitw` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-nitw` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-nitw` `projects.count`: fails (not inspected; test split).
- `tpl-nitw` `projects[0].bulletCount`: fails (not inspected; test split).
- `tpl-nitw` `projects[1].bulletCount`: fails (not inspected; test split).
- `tpl-nitw` `education.count`: fails (not inspected; test split).
- `tpl-sliet` `links.kinds`: fails (not inspected; test split).
- `tpl-sliet` `sectionKinds`: fails (not inspected; test split).
- `tpl-sliet` `experience.count`: fails (not inspected; test split).
- `tpl-sliet` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-sliet` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-sliet` `projects.count`: fails (not inspected; test split).
- `tpl-sliet` `projects[0].bulletCount`: fails (not inspected; test split).
- `tpl-sliet` `projects[1].bulletCount`: fails (not inspected; test split).
- `tpl-sliet` `education.count`: fails (not inspected; test split).
- `tpl-sliet` `education[0].institution`: fails (not inspected; test split).
- `tpl-twocol` `links.kinds`: fails (not inspected; test split).
- `tpl-twocol` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-twocol` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-yuan` `name`: fails (not inspected; test split).
- `tpl-yuan` `email`: fails (not inspected; test split).
- `tpl-yuan` `links.kinds`: fails (not inspected; test split).
- `tpl-yuan` `skills`: fails (not inspected; test split).
- `tpl-yuan` `sectionKinds`: fails (not inspected; test split).
- `tpl-yuan` `experience.count`: fails (not inspected; test split).
- `tpl-yuan` `experience[0].title`: fails (not inspected; test split).
- `tpl-yuan` `experience[0].organization`: fails (not inspected; test split).
- `tpl-yuan` `experience[0].start`: fails (not inspected; test split).
- `tpl-yuan` `experience[0].end`: fails (not inspected; test split).
- `tpl-yuan` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-yuan` `experience[1].title`: fails (not inspected; test split).
- `tpl-yuan` `experience[1].organization`: fails (not inspected; test split).
- `tpl-yuan` `experience[1].start`: fails (not inspected; test split).
- `tpl-yuan` `experience[1].end`: fails (not inspected; test split).
- `tpl-yuan` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-yuan` `projects.count`: fails (not inspected; test split).
- `tpl-yuan` `projects[0].title`: fails (not inspected; test split).
- `tpl-yuan` `projects[0].bulletCount`: fails (not inspected; test split).
- `tpl-yuan` `projects[1].title`: fails (not inspected; test split).
- `tpl-yuan` `projects[1].bulletCount`: fails (not inspected; test split).
- `tpl-yuan` `education.count`: fails (not inspected; test split).
- `tpl-yuan` `education[0].degree`: fails (not inspected; test split).
- `tpl-yuan` `education[0].field`: fails (not inspected; test split).
- `tpl-yuan` `education[0].start`: fails (not inspected; test split).
- `tpl-yuan` `education[0].end`: fails (not inspected; test split).
- `tpl-yuan` `education[1].degree`: fails (not inspected; test split).
- `tpl-yuan` `education[1].field`: fails (not inspected; test split).
- `tpl-yuan` `education[1].start`: fails (not inspected; test split).
- `tpl-yuan` `education[1].end`: fails (not inspected; test split).
