# Evaluation results

Parser version `0.3.0-2b`. Cases: corpus.dev 6, corpus.test 3, local.dev 9, local.test 7.

> The corpus is small and synthetic or placeholder-only; these numbers describe these cases only and are not a claim about how the parser generalises to real resumes.

`corpus` is the committed synthetic corpus; `local` is the gitignored eval/local-only/
template corpus (see eval/LOCAL_CORPUS.md), absent in other clones. Private cases are never
reported here.

Scores are means over the n scored observations: 1/0 for exact fields and counts, set F1 for
link kinds, skills, section kinds and project technologies.

| metric | corpus.dev | corpus.test | local.dev | local.test |
|---|---|---|---|---|
| name | 1.000 (n=6) | 1.000 (n=3) | 0.667 (n=9) | 0.286 (n=7) |
| email | 1.000 (n=6) | 1.000 (n=3) | 1.000 (n=8) | 0.857 (n=7) |
| phone | 1.000 (n=6) | 1.000 (n=3) | 0.750 (n=4) | – |
| links.kinds | 1.000 (n=6) | 1.000 (n=3) | 0.833 (n=6) | 0.250 (n=6) |
| skills | 1.000 (n=6) | 1.000 (n=3) | 0.700 (n=9) | 0.333 (n=3) |
| sectionKinds | 1.000 (n=6) | 1.000 (n=3) | 0.682 (n=9) | 0.575 (n=7) |
| experience.count | 1.000 (n=6) | 1.000 (n=3) | 0.444 (n=9) | 0.143 (n=7) |
| experience.title | 1.000 (n=11) | 0.750 (n=4) | 0.222 (n=9) | 0.333 (n=6) |
| experience.organization | 1.000 (n=11) | 0.750 (n=4) | 0.286 (n=7) | 0.000 (n=4) |
| experience.start | 1.000 (n=11) | 1.000 (n=4) | 0.300 (n=10) | 0.333 (n=6) |
| experience.end | 1.000 (n=11) | 1.000 (n=4) | 0.231 (n=13) | 0.333 (n=6) |
| experience.bulletCount | 1.000 (n=11) | 1.000 (n=4) | 0.154 (n=13) | 0.143 (n=14) |
| projects.count | 1.000 (n=6) | 1.000 (n=3) | 0.778 (n=9) | 0.286 (n=7) |
| projects.title | 1.000 (n=10) | 1.000 (n=1) | 0.750 (n=4) | 0.000 (n=3) |
| projects.technologies | 1.000 (n=10) | 1.000 (n=1) | 0.000 (n=3) | – |
| projects.bulletCount | 1.000 (n=10) | 1.000 (n=1) | 1.000 (n=7) | 0.000 (n=9) |
| education.count | 1.000 (n=6) | 1.000 (n=3) | 0.444 (n=9) | 0.000 (n=7) |
| education.institution | 1.000 (n=6) | 1.000 (n=1) | 0.429 (n=7) | 0.000 (n=3) |
| education.degree | 1.000 (n=6) | 0.000 (n=1) | 0.500 (n=4) | 0.000 (n=5) |
| education.field | 1.000 (n=6) | 0.000 (n=1) | 0.500 (n=4) | 0.000 (n=5) |
| education.start | 1.000 (n=6) | 1.000 (n=1) | 0.600 (n=5) | 0.000 (n=5) |
| education.end | 1.000 (n=6) | 1.000 (n=1) | 0.500 (n=6) | 0.000 (n=5) |

## Failures per case (field names only)

- `aligned` (corpus, dev): all scored fields pass
  - warnings: `icon_font_glyphs`
- `dense` (corpus, dev): all scored fields pass
  - warnings: none
- `links` (corpus, test): all scored fields pass
  - warnings: `no_experience_section`
- `single_column` (corpus, dev): all scored fields pass
  - warnings: none
- `swapped` (corpus, test): `experience[2].title`, `experience[2].organization`
  - warnings: `experience_header_ambiguous`
- `table` (corpus, dev): all scored fields pass
  - warnings: none
- `three_projects` (corpus, dev): all scored fields pass
  - warnings: none
- `two_column` (corpus, test): `education[0].degree`, `education[0].field`
  - warnings: none
- `word_bullets` (corpus, dev): all scored fields pass
  - warnings: none
- `tpl-abey` (local, dev): `skills`, `sectionKinds`, `education.count`; education count gold 2, got 3
  - warnings: `icon_font_glyphs`
- `tpl-anon` (local, dev): `phone`, `projects[3].title`
  - warnings: none
- `tpl-chrono` (local, dev): `name`, `skills`, `sectionKinds`, `experience.count`, `experience[0].title`, `experience[0].organization`, `experience[0].start`, `experience[0].end`, `experience[0].bulletCount`, `experience[1].title`, `experience[1].organization`, `experience[1].start`, `experience[1].end`, `experience[1].bulletCount`, `education[0].institution`; experience count gold 2, got 1
  - warnings: `no_name`, `experience_header_ambiguous`
- `tpl-cjk` (local, dev): `name`, `skills`, `sectionKinds`, `experience.count`, `experience[0].end`, `experience[0].bulletCount`, `experience[1].end`, `experience[1].bulletCount`, `experience[2].end`, `experience[2].bulletCount`, `projects.count`, `projects[0].technologies`, `projects[1].technologies`, `projects[2].technologies`; experience count gold 3, got 0; projects count gold 3, got 0
  - warnings: `no_experience_section`
- `tpl-creative` (local, dev): `name`, `sectionKinds`, `experience.count`, `experience[0].title`, `experience[0].organization`, `experience[0].start`, `experience[0].end`, `experience[0].bulletCount`, `experience[1].title`, `experience[1].start`, `experience[1].end`, `experience[1].bulletCount`, `education[0].institution`, `education[0].degree`, `education[0].field`; experience count gold 2, got 1
  - warnings: none
- `tpl-harvard` (local, test): `sectionKinds`, `experience.count`, `experience[0].bulletCount`, `experience[1].bulletCount`, `education.count`; experience count gold 2, got 1; education count gold 3, got 2
  - warnings: none
- `tpl-iiitg` (local, test): `name`, `links.kinds`, `sectionKinds`, `experience.count`, `experience[0].bulletCount`, `experience[1].bulletCount`, `projects.count`, `projects[0].bulletCount`, `projects[1].bulletCount`, `education.count`, `education[0].institution`; experience count gold 2, got 1; projects count gold 2, got 1; education count gold 3, got 1
  - warnings: `icon_font_glyphs`, `no_name`
- `tpl-mbzuai` (local, test): `sectionKinds`, `projects.count`, `projects[0].title`, `projects[0].bulletCount`, `education.count`, `education[0].degree`, `education[0].field`, `education[0].start`, `education[0].end`, `education[1].degree`, `education[1].field`, `education[1].start`, `education[1].end`; projects count gold 1, got 0; education count gold 2, got 3
  - warnings: none
- `tpl-modern` (local, dev): `links.kinds`, `skills`, `sectionKinds`, `experience.count`, `experience[0].title`, `experience[0].organization`, `experience[0].start`, `experience[0].end`, `experience[0].bulletCount`, `experience[1].title`, `experience[1].organization`, `experience[1].start`, `experience[1].end`, `experience[1].bulletCount`, `education.count`, `education[0].institution`, `education[0].degree`, `education[0].field`, `education[0].start`, `education[0].end`; experience count gold 2, got 0; education count gold 1, got 0
  - warnings: `no_headings`, `no_experience_section`
- `tpl-nitw` (local, test): `name`, `links.kinds`, `sectionKinds`, `experience.count`, `experience[0].bulletCount`, `experience[1].bulletCount`, `projects.count`, `projects[0].bulletCount`, `projects[1].bulletCount`, `education.count`; experience count gold 2, got 1; projects count gold 2, got 1; education count gold 3, got 1
  - warnings: `icon_font_glyphs`, `no_name`
- `tpl-resume2` (local, dev): `skills`, `sectionKinds`, `projects.count`, `education.count`; projects count gold 2, got 1; education count gold 1, got 2
  - warnings: `experience_header_ambiguous`
- `tpl-sliet` (local, test): `name`, `links.kinds`, `sectionKinds`, `experience.count`, `experience[0].bulletCount`, `experience[1].bulletCount`, `projects.count`, `projects[0].bulletCount`, `projects[1].bulletCount`, `education.count`, `education[0].institution`; experience count gold 2, got 1; projects count gold 2, got 1; education count gold 2, got 1
  - warnings: `icon_font_glyphs`, `no_name`
- `tpl-twocol` (local, test): `name`, `links.kinds`, `skills`, `sectionKinds`, `experience.count`, `experience[0].title`, `experience[0].organization`, `experience[0].start`, `experience[0].end`, `experience[0].bulletCount`, `experience[1].title`, `experience[1].organization`, `experience[1].start`, `experience[1].end`, `experience[1].bulletCount`, `education.count`, `education[0].institution`, `education[0].degree`, `education[0].field`, `education[0].start`, `education[0].end`; experience count gold 2, got 0; education count gold 1, got 0
  - warnings: `no_headings`, `no_experience_section`
- `tpl-usajobs` (local, dev): `sectionKinds`, `experience[0].bulletCount`, `education.count`, `education[0].end`; education count gold 1, got 2
  - warnings: `experience_header_ambiguous`
- `tpl-yuan` (local, test): `name`, `email`, `links.kinds`, `skills`, `sectionKinds`, `experience.count`, `experience[0].title`, `experience[0].organization`, `experience[0].start`, `experience[0].end`, `experience[0].bulletCount`, `experience[1].title`, `experience[1].organization`, `experience[1].start`, `experience[1].end`, `experience[1].bulletCount`, `projects.count`, `projects[0].title`, `projects[0].bulletCount`, `projects[1].title`, `projects[1].bulletCount`, `education.count`, `education[0].degree`, `education[0].field`, `education[0].start`, `education[0].end`, `education[1].degree`, `education[1].field`, `education[1].start`, `education[1].end`; experience count gold 2, got 0; projects count gold 2, got 0; education count gold 2, got 0
  - warnings: `no_headings`, `no_name`, `no_experience_section`
- `tpl-zlad` (local, dev): `skills`, `sectionKinds`, `experience.count`, `experience[0].title`, `experience[0].start`, `experience[0].end`, `experience[0].bulletCount`, `education.count`, `education[0].institution`, `education[0].start`, `education[0].end`; experience count gold 1, got 0; education count gold 1, got 0
  - warnings: `no_headings`, `no_contact`, `no_experience_section`
