# Evaluation results

Parser version `0.3.0-2b`. Cases: dev 6, test 3, private 0.

> The corpus is small and synthetic; these numbers describe these cases only and are not a claim about how the parser generalises to real resumes.

Scores are means over the n scored observations: 1/0 for exact fields and counts, set F1 for
link kinds, skills, section kinds and project technologies.

| metric | dev | test | private |
|---|---|---|---|
| name | 1.000 (n=6) | 1.000 (n=3) | – |
| email | 1.000 (n=6) | 1.000 (n=3) | – |
| phone | 1.000 (n=6) | 1.000 (n=3) | – |
| links.kinds | 1.000 (n=6) | 1.000 (n=3) | – |
| skills | 1.000 (n=6) | 1.000 (n=3) | – |
| sectionKinds | 1.000 (n=6) | 1.000 (n=3) | – |
| experience.count | 1.000 (n=6) | 1.000 (n=3) | – |
| experience.title | 1.000 (n=11) | 0.750 (n=4) | – |
| experience.organization | 1.000 (n=11) | 0.750 (n=4) | – |
| experience.start | 1.000 (n=11) | 1.000 (n=4) | – |
| experience.end | 1.000 (n=11) | 1.000 (n=4) | – |
| experience.bulletCount | 1.000 (n=11) | 1.000 (n=4) | – |
| projects.count | 1.000 (n=6) | 1.000 (n=3) | – |
| projects.title | 1.000 (n=10) | 1.000 (n=1) | – |
| projects.technologies | 1.000 (n=10) | 1.000 (n=1) | – |
| projects.bulletCount | 1.000 (n=10) | 1.000 (n=1) | – |
| education.count | 1.000 (n=6) | 1.000 (n=3) | – |
| education.institution | 1.000 (n=6) | 1.000 (n=1) | – |
| education.degree | 1.000 (n=6) | 0.000 (n=1) | – |
| education.field | 1.000 (n=6) | 0.000 (n=1) | – |
| education.start | 1.000 (n=6) | 1.000 (n=1) | – |
| education.end | 1.000 (n=6) | 1.000 (n=1) | – |

## Failures per case (field names only)

- `aligned` (dev): all scored fields pass
  - warnings: `icon_font_glyphs`
- `dense` (dev): all scored fields pass
  - warnings: none
- `links` (test): all scored fields pass
  - warnings: `no_experience_section`
- `single_column` (dev): all scored fields pass
  - warnings: none
- `swapped` (test): `experience[2].title`, `experience[2].organization`
  - warnings: `experience_header_ambiguous`
- `table` (dev): all scored fields pass
  - warnings: none
- `three_projects` (dev): all scored fields pass
  - warnings: none
- `two_column` (test): `education[0].degree`, `education[0].field`
  - warnings: none
- `word_bullets` (dev): all scored fields pass
  - warnings: none
