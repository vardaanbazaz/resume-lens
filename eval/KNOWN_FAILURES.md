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

None at parser version `0.3.0-2b`.

## Corpus, test split (not inspected)

- `swapped` `experience[2].title`: fails (not inspected; test split).
- `swapped` `experience[2].organization`: fails (not inspected; test split).
- `two_column` `education[0].degree`: fails (not inspected; test split).
- `two_column` `education[0].field`: fails (not inspected; test split).

## Local, dev split (eval/local-only/, inspected)

- `tpl-abey` `skills`: the 'COURSEWORK / SKILLS' items are not read as skills (only TECHNICAL SKILLS is).
- `tpl-abey` `sectionKinds`: 'COURSEWORK / SKILLS' is not a recognised heading and singular 'EXTRACURRICULAR' maps to other, not activities.
- `tpl-abey` `education.count`: the unrecognised 'COURSEWORK / SKILLS' heading is read as a third education entry.
- `tpl-anon` `phone`: phone written with middle dots '(123) · 456 · 7890' is not extracted.
- `tpl-anon` `projects[3].title`: title 'Design Project - Water Jet Propelled Vehicle' is split at ' - ' into title and technologies.
- `tpl-chrono` `name`: no name found (`no_name` warning).
- `tpl-chrono` `skills`: the '---' separator line under the skills list is taken as a skill.
- `tpl-chrono` `sectionKinds`: 'Additional Information' (kind other) on page 2 is not detected as a heading.
- `tpl-chrono` `experience.count`: two entries without bullet markers merged into one (experience_header_ambiguous).
- `tpl-chrono` `experience[0].title`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[0].organization`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[0].start`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[0].end`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[0].bulletCount`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[1].title`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[1].organization`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[1].start`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[1].end`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `experience[1].bulletCount`: consequence of a single merged experience entry (13 bullets, no title/org/dates): lines without bullet markers and no blank-line cue are not split into entries.
- `tpl-chrono` `education[0].institution`: institution cut to 'University of Illinois' before 'at Chicago'.
- `tpl-cjk` `name`: name taken from the left contact block ('YourPhoneNumberYourLocation') instead of the centred name.
- `tpl-cjk` `skills`: group labels and text of the unrecognised project and experience sections are read as skills.
- `tpl-cjk` `sectionKinds`: 'Project Summary' and 'Recent Work Experience' are not recognised headings.
- `tpl-cjk` `experience.count`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `experience[0].end`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `experience[0].bulletCount`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `experience[1].end`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `experience[1].bulletCount`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `experience[2].end`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `experience[2].bulletCount`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `projects.count`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `projects[0].technologies`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `projects[1].technologies`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-cjk` `projects[2].technologies`: 'Recent Work Experience' and 'Project Summary' are not recognised headings, so their content is absorbed into skills and no experience or project entries are built.
- `tpl-creative` `name`: the leading emoji icon is kept in the name ('🎨 <Name>').
- `tpl-creative` `sectionKinds`: '💬 Additional' (kind other) is not detected as a heading.
- `tpl-creative` `experience.count`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[0].title`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[0].organization`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[0].start`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[0].end`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[0].bulletCount`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[1].title`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[1].start`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[1].end`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `experience[1].bulletCount`: the two experience entries are merged into one, with no organization or dates.
- `tpl-creative` `education[0].institution`: location ', New York, NY' kept in the institution.
- `tpl-creative` `education[0].degree`: 'B.F.A. in Graphic Design' is not split into degree and field.
- `tpl-creative` `education[0].field`: 'B.F.A. in Graphic Design' is not split into degree and field.
- `tpl-modern` `links.kinds`: 'LinkedIn: /in/emmacarter' (no domain) is not read as a link.
- `tpl-modern` `skills`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `sectionKinds`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience.count`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[0].title`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[0].organization`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[0].start`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[0].end`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[0].bulletCount`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[1].title`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[1].organization`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[1].start`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[1].end`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `experience[1].bulletCount`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `education.count`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `education[0].institution`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `education[0].degree`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `education[0].field`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `education[0].start`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-modern` `education[0].end`: no headings found: page 1 holds only the name and the content is on page 2 in a two-column layout with a sidebar, so no sections are built.
- `tpl-resume2` `skills`: group label 'Programing Languages' is taken as a skill.
- `tpl-resume2` `sectionKinds`: the right-column 'LINKS' heading (kind other) is not detected.
- `tpl-resume2` `projects.count`: the two placeholder projects are merged into one (13 bullets).
- `tpl-resume2` `education.count`: the degree line under the institution line is read as a second entry.
- `tpl-usajobs` `sectionKinds`: 'Job Related Training', 'Affiliations', 'Professional Publications' and 'Additional Information' are not recognised headings.
- `tpl-usajobs` `experience[0].bulletCount`: the 'Supervisor: ...' line is counted as a bullet.
- `tpl-usajobs` `education.count`: the unrecognised 'Job Related Training' section is read as a second education entry.
- `tpl-usajobs` `education[0].end`: M/YYYY date '8/2022' is read as '2022', dropping the month.
- `tpl-zlad` `skills`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `sectionKinds`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `experience.count`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `experience[0].title`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `experience[0].start`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `experience[0].end`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `experience[0].bulletCount`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `education.count`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `education[0].institution`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `education[0].start`: no headings found: the centred headings between rules are not detected, so no sections are built.
- `tpl-zlad` `education[0].end`: no headings found: the centred headings between rules are not detected, so no sections are built.

## Local, test split (eval/local-only/, not inspected)

- `tpl-harvard` `sectionKinds`: fails (not inspected; test split).
- `tpl-harvard` `experience.count`: fails (not inspected; test split).
- `tpl-harvard` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-harvard` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-harvard` `education.count`: fails (not inspected; test split).
- `tpl-iiitg` `name`: fails (not inspected; test split).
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
- `tpl-mbzuai` `projects.count`: fails (not inspected; test split).
- `tpl-mbzuai` `projects[0].title`: fails (not inspected; test split).
- `tpl-mbzuai` `projects[0].bulletCount`: fails (not inspected; test split).
- `tpl-mbzuai` `education.count`: fails (not inspected; test split).
- `tpl-mbzuai` `education[0].degree`: fails (not inspected; test split).
- `tpl-mbzuai` `education[0].field`: fails (not inspected; test split).
- `tpl-mbzuai` `education[0].start`: fails (not inspected; test split).
- `tpl-mbzuai` `education[0].end`: fails (not inspected; test split).
- `tpl-mbzuai` `education[1].degree`: fails (not inspected; test split).
- `tpl-mbzuai` `education[1].field`: fails (not inspected; test split).
- `tpl-mbzuai` `education[1].start`: fails (not inspected; test split).
- `tpl-mbzuai` `education[1].end`: fails (not inspected; test split).
- `tpl-nitw` `name`: fails (not inspected; test split).
- `tpl-nitw` `links.kinds`: fails (not inspected; test split).
- `tpl-nitw` `sectionKinds`: fails (not inspected; test split).
- `tpl-nitw` `experience.count`: fails (not inspected; test split).
- `tpl-nitw` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-nitw` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-nitw` `projects.count`: fails (not inspected; test split).
- `tpl-nitw` `projects[0].bulletCount`: fails (not inspected; test split).
- `tpl-nitw` `projects[1].bulletCount`: fails (not inspected; test split).
- `tpl-nitw` `education.count`: fails (not inspected; test split).
- `tpl-sliet` `name`: fails (not inspected; test split).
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
- `tpl-twocol` `name`: fails (not inspected; test split).
- `tpl-twocol` `links.kinds`: fails (not inspected; test split).
- `tpl-twocol` `skills`: fails (not inspected; test split).
- `tpl-twocol` `sectionKinds`: fails (not inspected; test split).
- `tpl-twocol` `experience.count`: fails (not inspected; test split).
- `tpl-twocol` `experience[0].title`: fails (not inspected; test split).
- `tpl-twocol` `experience[0].organization`: fails (not inspected; test split).
- `tpl-twocol` `experience[0].start`: fails (not inspected; test split).
- `tpl-twocol` `experience[0].end`: fails (not inspected; test split).
- `tpl-twocol` `experience[0].bulletCount`: fails (not inspected; test split).
- `tpl-twocol` `experience[1].title`: fails (not inspected; test split).
- `tpl-twocol` `experience[1].organization`: fails (not inspected; test split).
- `tpl-twocol` `experience[1].start`: fails (not inspected; test split).
- `tpl-twocol` `experience[1].end`: fails (not inspected; test split).
- `tpl-twocol` `experience[1].bulletCount`: fails (not inspected; test split).
- `tpl-twocol` `education.count`: fails (not inspected; test split).
- `tpl-twocol` `education[0].institution`: fails (not inspected; test split).
- `tpl-twocol` `education[0].degree`: fails (not inspected; test split).
- `tpl-twocol` `education[0].field`: fails (not inspected; test split).
- `tpl-twocol` `education[0].start`: fails (not inspected; test split).
- `tpl-twocol` `education[0].end`: fails (not inspected; test split).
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
