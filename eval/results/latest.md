# Evaluation results

Parser version `0.4.0-4`. Cases: corpus.dev 9, corpus.test 3, local.dev 9, local.test 7, gen.dev 60, gen.test 36.

> The corpus is small and synthetic or placeholder-only; these numbers describe these cases only and are not a claim about how the parser generalises to real resumes.

`corpus` is the committed synthetic corpus; `local` is the gitignored eval/local-only/
template corpus (see eval/LOCAL_CORPUS.md), absent in other clones. Private cases are never
reported here.

Scores are means over the n scored observations: 1/0 for exact fields and counts, set F1 for
link kinds, skills, section kinds and project technologies.

| metric | corpus.dev | corpus.test | local.dev | local.test | gen.dev | gen.test |
|---|---|---|---|---|---|---|
| name | 1.000 (n=9) | 1.000 (n=3) | 1.000 (n=9) | 0.857 (n=7) | 1.000 (n=60) | 1.000 (n=36) |
| email | 1.000 (n=9) | 1.000 (n=3) | 1.000 (n=8) | 0.857 (n=7) | 1.000 (n=60) | 1.000 (n=36) |
| phone | 1.000 (n=8) | 1.000 (n=3) | 1.000 (n=4) | – | 1.000 (n=60) | 1.000 (n=36) |
| links.kinds | 1.000 (n=8) | 1.000 (n=3) | 1.000 (n=6) | 0.250 (n=6) | 1.000 (n=60) | 1.000 (n=36) |
| skills | 1.000 (n=9) | 1.000 (n=3) | 0.988 (n=9) | 0.667 (n=3) | 0.583 (n=60) | 0.694 (n=36) |
| sectionKinds | 1.000 (n=9) | 1.000 (n=3) | 1.000 (n=9) | 0.791 (n=7) | 0.571 (n=60) | 0.688 (n=36) |
| experience.count | 1.000 (n=9) | 1.000 (n=3) | 1.000 (n=9) | 0.286 (n=7) | 0.333 (n=60) | 0.556 (n=36) |
| experience.title | 1.000 (n=16) | 0.750 (n=4) | 1.000 (n=9) | 0.667 (n=6) | 0.161 (n=180) | 0.177 (n=113) |
| experience.organization | 1.000 (n=16) | 0.750 (n=4) | 1.000 (n=7) | 0.500 (n=4) | 0.156 (n=180) | 0.177 (n=113) |
| experience.start | 1.000 (n=16) | 1.000 (n=4) | 1.000 (n=10) | 0.667 (n=6) | 0.161 (n=180) | 0.248 (n=113) |
| experience.end | 1.000 (n=16) | 1.000 (n=4) | 1.000 (n=13) | 0.667 (n=6) | 0.161 (n=180) | 0.248 (n=113) |
| experience.bulletCount | 1.000 (n=16) | 1.000 (n=4) | 1.000 (n=13) | 0.143 (n=14) | 0.322 (n=180) | 0.513 (n=113) |
| projects.count | 1.000 (n=9) | 1.000 (n=3) | 1.000 (n=9) | 0.429 (n=7) | 0.683 (n=60) | 0.639 (n=36) |
| projects.title | 1.000 (n=13) | 1.000 (n=1) | 1.000 (n=4) | 0.333 (n=3) | 0.474 (n=78) | 0.565 (n=69) |
| projects.technologies | 1.000 (n=12) | 1.000 (n=1) | 1.000 (n=3) | – | 0.474 (n=78) | 0.565 (n=69) |
| projects.bulletCount | 1.000 (n=11) | 1.000 (n=1) | 1.000 (n=7) | 0.111 (n=9) | 0.513 (n=78) | 0.565 (n=69) |
| education.count | 1.000 (n=9) | 1.000 (n=3) | 1.000 (n=9) | 0.143 (n=7) | 0.433 (n=60) | 0.694 (n=36) |
| education.institution | 1.000 (n=8) | 1.000 (n=1) | 1.000 (n=7) | 0.333 (n=3) | 0.368 (n=76) | 0.655 (n=58) |
| education.degree | 1.000 (n=8) | 0.000 (n=1) | 1.000 (n=4) | 0.200 (n=5) | 0.368 (n=76) | 0.466 (n=58) |
| education.field | 1.000 (n=8) | 0.000 (n=1) | 1.000 (n=4) | 0.200 (n=5) | 0.368 (n=76) | 0.466 (n=58) |
| education.start | 1.000 (n=8) | 1.000 (n=1) | 1.000 (n=5) | 0.200 (n=5) | 0.368 (n=76) | 0.707 (n=58) |
| education.end | 1.000 (n=8) | 1.000 (n=1) | 1.000 (n=6) | 0.200 (n=5) | 0.368 (n=76) | 0.707 (n=58) |

## Failures per case (field names only)

- `aligned` (corpus, dev): all scored fields pass
  - warnings: `icon_font_glyphs`
- `centred_headings` (corpus, dev): all scored fields pass
  - warnings: none
- `dense` (corpus, dev): all scored fields pass
  - warnings: none
- `header_page` (corpus, dev): all scored fields pass
  - warnings: none
- `links` (corpus, test): all scored fields pass
  - warnings: `no_experience_section`
- `plain_entries` (corpus, dev): all scored fields pass
  - warnings: none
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
- `tpl-abey` (local, dev): all scored fields pass
  - warnings: `icon_font_glyphs`
- `tpl-anon` (local, dev): all scored fields pass
  - warnings: none
- `tpl-chrono` (local, dev): all scored fields pass
  - warnings: `emoji_glyphs`
- `tpl-cjk` (local, dev): all scored fields pass
  - warnings: none
- `tpl-creative` (local, dev): all scored fields pass
  - warnings: `emoji_glyphs`
- `tpl-harvard` (local, test): `experience.count`, `experience[0].bulletCount`, `experience[1].bulletCount`, `education.count`; experience count gold 2, got 1; education count gold 3, got 2
  - warnings: none
- `tpl-iiitg` (local, test): `links.kinds`, `sectionKinds`, `experience.count`, `experience[0].bulletCount`, `experience[1].bulletCount`, `projects.count`, `projects[0].bulletCount`, `projects[1].bulletCount`, `education.count`, `education[0].institution`; experience count gold 2, got 1; projects count gold 2, got 1; education count gold 3, got 1
  - warnings: `icon_font_glyphs`
- `tpl-mbzuai` (local, test): `sectionKinds`, `education.count`, `education[0].degree`, `education[0].field`, `education[0].start`, `education[0].end`, `education[1].degree`, `education[1].field`, `education[1].start`, `education[1].end`; education count gold 2, got 3
  - warnings: none
- `tpl-modern` (local, dev): all scored fields pass
  - warnings: `emoji_glyphs`
- `tpl-nitw` (local, test): `links.kinds`, `sectionKinds`, `experience.count`, `experience[0].bulletCount`, `experience[1].bulletCount`, `projects.count`, `projects[0].bulletCount`, `projects[1].bulletCount`, `education.count`; experience count gold 2, got 1; projects count gold 2, got 1; education count gold 3, got 1
  - warnings: `icon_font_glyphs`
- `tpl-resume2` (local, dev): all scored fields pass
  - warnings: `experience_header_ambiguous`
- `tpl-sliet` (local, test): `links.kinds`, `sectionKinds`, `experience.count`, `experience[0].bulletCount`, `experience[1].bulletCount`, `projects.count`, `projects[0].bulletCount`, `projects[1].bulletCount`, `education.count`, `education[0].institution`; experience count gold 2, got 1; projects count gold 2, got 1; education count gold 2, got 1
  - warnings: `icon_font_glyphs`
- `tpl-twocol` (local, test): `links.kinds`, `experience[0].bulletCount`, `experience[1].bulletCount`
  - warnings: none
- `tpl-usajobs` (local, dev): all scored fields pass
  - warnings: `experience_header_ambiguous`
- `tpl-yuan` (local, test): `name`, `email`, `links.kinds`, `skills`, `sectionKinds`, `experience.count`, `experience[0].title`, `experience[0].organization`, `experience[0].start`, `experience[0].end`, `experience[0].bulletCount`, `experience[1].title`, `experience[1].organization`, `experience[1].start`, `experience[1].end`, `experience[1].bulletCount`, `projects.count`, `projects[0].title`, `projects[0].bulletCount`, `projects[1].title`, `projects[1].bulletCount`, `education.count`, `education[0].degree`, `education[0].field`, `education[0].start`, `education[0].end`, `education[1].degree`, `education[1].field`, `education[1].start`, `education[1].end`; experience count gold 2, got 0; projects count gold 2, got 0; education count gold 2, got 0
  - warnings: `no_headings`, `no_experience_section`
- `tpl-zlad` (local, dev): `skills`
  - warnings: `no_contact`

## gen.dev per-axis breakdown

Generated dev cases only (tools/gen_resumes.py). Each cell is the mean score (n scored
observations) over the cases with that axis value. `gen.test` is reported only in the
table above, never broken down.

| axis=value | cases | overall | name | sectionKinds | experience.count | experience.title | experience.organization | experience.start | experience.bulletCount | education.institution |
|---|---|---|---|---|---|---|---|---|---|---|
| body_font=helvetica | 31 | 0.40 (1111) | 1.00 (31) | 0.61 (31) | 0.35 (31) | 0.18 (95) | 0.17 (95) | 0.18 (95) | 0.35 (95) | 0.36 (42) |
| body_font=times | 29 | 0.40 (943) | 1.00 (29) | 0.52 (29) | 0.31 (29) | 0.14 (85) | 0.14 (85) | 0.14 (85) | 0.29 (85) | 0.38 (34) |
| bullet_glyph=- | 8 | 0.31 (284) | 1.00 (8) | 0.59 (8) | 0.25 (8) | 0.12 (26) | 0.12 (26) | 0.12 (26) | 0.23 (26) | 0.27 (11) |
| bullet_glyph=– | 8 | 0.36 (289) | 1.00 (8) | 0.46 (8) | 0.38 (8) | 0.16 (25) | 0.16 (25) | 0.16 (25) | 0.28 (25) | 0.30 (10) |
| bullet_glyph=• | 17 | 0.50 (574) | 1.00 (17) | 0.64 (17) | 0.53 (17) | 0.36 (50) | 0.34 (50) | 0.36 (50) | 0.54 (50) | 0.33 (21) |
| bullet_glyph=▪ | 12 | 0.35 (381) | 1.00 (12) | 0.50 (12) | 0.25 (12) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.30 (37) | 0.36 (11) |
| bullet_glyph=none | 15 | 0.40 (526) | 1.00 (15) | 0.60 (15) | 0.20 (15) | 0.10 (42) | 0.10 (42) | 0.10 (42) | 0.17 (42) | 0.48 (23) |
| columns=single | 48 | 0.38 (1621) | 1.00 (48) | 0.59 (48) | 0.29 (48) | 0.13 (143) | 0.13 (143) | 0.13 (143) | 0.29 (143) | 0.37 (60) |
| columns=two_column | 12 | 0.47 (433) | 1.00 (12) | 0.51 (12) | 0.50 (12) | 0.27 (37) | 0.24 (37) | 0.27 (37) | 0.46 (37) | 0.38 (16) |
| contact_sep=• | 32 | 0.43 (1074) | 1.00 (32) | 0.59 (32) | 0.34 (32) | 0.24 (91) | 0.23 (91) | 0.24 (91) | 0.33 (91) | 0.37 (41) |
| contact_sep=| | 28 | 0.37 (980) | 1.00 (28) | 0.55 (28) | 0.32 (28) | 0.08 (89) | 0.08 (89) | 0.08 (89) | 0.31 (89) | 0.37 (35) |
| date_format=01/2020 | 10 | 0.30 (346) | 1.00 (10) | 0.52 (10) | 0.30 (10) | 0.10 (31) | 0.10 (31) | 0.10 (31) | 0.32 (31) | 0.23 (13) |
| date_format=2020 | 19 | 0.36 (597) | 1.00 (19) | 0.56 (19) | 0.21 (19) | 0.17 (54) | 0.17 (54) | 0.17 (54) | 0.17 (54) | 0.29 (21) |
| date_format=2020-01 | 16 | 0.32 (559) | 1.00 (16) | 0.52 (16) | 0.31 (16) | 0.00 (50) | 0.00 (50) | 0.00 (50) | 0.30 (50) | 0.29 (21) |
| date_format=Jan 2020 | 15 | 0.59 (552) | 1.00 (15) | 0.68 (15) | 0.53 (15) | 0.38 (45) | 0.36 (45) | 0.38 (45) | 0.53 (45) | 0.62 (21) |
| density=airy | 22 | 0.43 (746) | 1.00 (22) | 0.67 (22) | 0.32 (22) | 0.17 (65) | 0.15 (65) | 0.17 (65) | 0.32 (65) | 0.42 (26) |
| density=compact | 17 | 0.43 (589) | 1.00 (17) | 0.51 (17) | 0.35 (17) | 0.26 (53) | 0.26 (53) | 0.26 (53) | 0.32 (53) | 0.38 (24) |
| density=normal | 21 | 0.34 (719) | 1.00 (21) | 0.52 (21) | 0.33 (21) | 0.06 (62) | 0.06 (62) | 0.06 (62) | 0.32 (62) | 0.31 (26) |
| entries_without_bullets=no | 48 | 0.42 (1625) | 1.00 (48) | 0.58 (48) | 0.33 (48) | 0.16 (143) | 0.15 (143) | 0.16 (143) | 0.32 (143) | 0.41 (59) |
| entries_without_bullets=yes | 12 | 0.34 (429) | 1.00 (12) | 0.54 (12) | 0.33 (12) | 0.16 (37) | 0.16 (37) | 0.16 (37) | 0.32 (37) | 0.24 (17) |
| entry_style=plain_lines | 12 | 0.33 (405) | 1.00 (12) | 0.50 (12) | 0.00 (12) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.43 (14) |
| entry_style=right_date | 24 | 0.58 (841) | 1.00 (24) | 0.61 (24) | 0.63 (24) | 0.41 (71) | 0.39 (71) | 0.41 (71) | 0.58 (71) | 0.52 (33) |
| entry_style=stacked | 24 | 0.25 (808) | 1.00 (24) | 0.57 (24) | 0.21 (24) | 0.00 (72) | 0.00 (72) | 0.00 (72) | 0.24 (72) | 0.17 (29) |
| heading_rule=drawn | 12 | 0.70 (408) | 1.00 (12) | 0.71 (12) | 0.75 (12) | 0.56 (34) | 0.56 (34) | 0.56 (34) | 0.71 (34) | 0.65 (17) |
| heading_rule=none | 36 | 0.38 (1239) | 1.00 (36) | 0.49 (36) | 0.31 (36) | 0.09 (109) | 0.08 (109) | 0.09 (109) | 0.31 (109) | 0.39 (44) |
| heading_rule=text | 12 | 0.18 (407) | 1.00 (12) | 0.67 (12) | 0.00 (12) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.00 (15) |
| heading_style=bold_caps | 12 | 0.70 (408) | 1.00 (12) | 0.71 (12) | 0.75 (12) | 0.56 (34) | 0.56 (34) | 0.56 (34) | 0.71 (34) | 0.65 (17) |
| heading_style=larger_plain | 12 | 0.32 (401) | 1.00 (12) | 0.46 (12) | 0.42 (12) | 0.00 (35) | 0.00 (35) | 0.00 (35) | 0.49 (35) | 0.36 (14) |
| heading_style=letter_spaced | 12 | 0.18 (407) | 1.00 (12) | 0.67 (12) | 0.00 (12) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.00 (15) |
| heading_style=plain_bold | 12 | 0.47 (433) | 1.00 (12) | 0.51 (12) | 0.50 (12) | 0.27 (37) | 0.24 (37) | 0.27 (37) | 0.46 (37) | 0.38 (16) |
| heading_style=small_caps | 12 | 0.33 (405) | 1.00 (12) | 0.50 (12) | 0.00 (12) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.00 (37) | 0.43 (14) |
| heading_synonyms=in_vocab | 28 | 0.58 (947) | 1.00 (28) | 0.93 (28) | 0.50 (28) | 0.27 (79) | 0.25 (79) | 0.27 (79) | 0.51 (79) | 0.67 (36) |
| heading_synonyms=mixed | 13 | 0.41 (436) | 1.00 (13) | 0.64 (13) | 0.46 (13) | 0.21 (39) | 0.21 (39) | 0.21 (39) | 0.46 (39) | 0.29 (14) |
| heading_synonyms=out_vocab | 19 | 0.14 (671) | 1.00 (19) | 0.00 (19) | 0.00 (19) | 0.00 (62) | 0.00 (62) | 0.00 (62) | 0.00 (62) | 0.00 (26) |
| icons=no | 38 | 0.40 (1291) | 1.00 (38) | 0.60 (38) | 0.34 (38) | 0.13 (113) | 0.12 (113) | 0.13 (113) | 0.33 (113) | 0.38 (48) |
| icons=yes | 22 | 0.40 (763) | 1.00 (22) | 0.53 (22) | 0.32 (22) | 0.21 (67) | 0.21 (67) | 0.21 (67) | 0.31 (67) | 0.36 (28) |
| name_placement=top_centred | 24 | 0.25 (808) | 1.00 (24) | 0.57 (24) | 0.21 (24) | 0.00 (72) | 0.00 (72) | 0.00 (72) | 0.24 (72) | 0.17 (29) |
| name_placement=top_left | 36 | 0.50 (1246) | 1.00 (36) | 0.57 (36) | 0.42 (36) | 0.27 (108) | 0.26 (108) | 0.27 (108) | 0.38 (108) | 0.49 (47) |
| pages=1 | 49 | 0.39 (1632) | 1.00 (49) | 0.54 (49) | 0.31 (49) | 0.14 (143) | 0.13 (143) | 0.14 (143) | 0.29 (143) | 0.36 (61) |
| pages=2 | 11 | 0.43 (422) | 1.00 (11) | 0.72 (11) | 0.45 (11) | 0.24 (37) | 0.24 (37) | 0.24 (37) | 0.46 (37) | 0.40 (15) |
| present_word=Current | 24 | 0.38 (795) | 1.00 (24) | 0.58 (24) | 0.33 (24) | 0.08 (72) | 0.07 (72) | 0.08 (72) | 0.32 (72) | 0.37 (27) |
| present_word=Ongoing | 11 | 0.41 (393) | 1.00 (11) | 0.39 (11) | 0.36 (11) | 0.24 (33) | 0.24 (33) | 0.24 (33) | 0.36 (33) | 0.40 (15) |
| present_word=Present | 25 | 0.42 (866) | 1.00 (25) | 0.65 (25) | 0.32 (25) | 0.20 (75) | 0.20 (75) | 0.20 (75) | 0.31 (75) | 0.35 (34) |
| section_order=shuffled | 28 | 0.45 (932) | 1.00 (28) | 0.68 (28) | 0.43 (28) | 0.22 (82) | 0.22 (82) | 0.22 (82) | 0.46 (82) | 0.39 (33) |
| section_order=standard | 32 | 0.36 (1122) | 1.00 (32) | 0.48 (32) | 0.25 (32) | 0.11 (98) | 0.10 (98) | 0.11 (98) | 0.20 (98) | 0.35 (43) |
| sections_missing=many | 8 | 0.42 (251) | 1.00 (8) | 0.48 (8) | 0.38 (8) | 0.20 (25) | 0.20 (25) | 0.20 (25) | 0.32 (25) | 0.33 (9) |
| sections_missing=none | 14 | 0.47 (507) | 1.00 (14) | 0.68 (14) | 0.43 (14) | 0.18 (38) | 0.18 (38) | 0.18 (38) | 0.45 (38) | 0.50 (22) |
| sections_missing=some | 38 | 0.37 (1296) | 1.00 (38) | 0.55 (38) | 0.29 (38) | 0.15 (117) | 0.14 (117) | 0.15 (117) | 0.28 (117) | 0.31 (45) |
| skills_layout=labelled | 33 | 0.42 (1132) | 1.00 (33) | 0.60 (33) | 0.36 (33) | 0.19 (102) | 0.18 (102) | 0.19 (102) | 0.34 (102) | 0.34 (41) |
| skills_layout=plain | 27 | 0.38 (922) | 1.00 (27) | 0.54 (27) | 0.30 (27) | 0.13 (78) | 0.13 (78) | 0.13 (78) | 0.29 (78) | 0.40 (35) |
