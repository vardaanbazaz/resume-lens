# Decisions

Newest first.

### 2026-12-03 — Phase 3C: seeded synthetic generator and the gen eval group
- **Decision:** `tools/gen_resumes.py` (reportlab only, deterministic from `--seed`, fixed PDF metadata) writes 8 layout families x 12 cases into the gitignored `eval/generated/` (`npm run eval:gen`). The dev/test split is by whole family and is frozen in `eval/generated_split.md`: dev = classic, smallcaps, letterspaced, twocolumn, bigplain; test = sidebar, table, centred. The harness has a fifth root `generated` with columns `gen.dev` / `gen.test`; `--dev-only` prints `gen.dev` plus a per-axis breakdown (mean of the main metrics per axis value, with n) and never parses or prints `gen.test`; the breakdown is written to eval/results only on the full run and only for `gen.dev`. Generated cases are reported in aggregate only (no per-case failure lines). `meta.json` gained optional `family` and `axes` keys. Parser untouched.
- **Why:** Hand-made fixtures were also used to write the parser, so a generator that varies layout, heading, entry, date, bullet and wording axes independently gives many labelled cases whose gold is exact by construction, and whole-family splits keep a held-out structure the parser author did not tune on.
- **Alternatives considered:** Word/ODT output through LibreOffice (no python-docx installed; reportlab is the only producer used); random split per case (leaks a layout into both sides); per-case failure lists for gen (60+ lines of noise, and for gen.test they would be diagnosis); adding `generated` as a required `EvalDirs` field (would break existing tests, so it is optional).
- **Tradeoff accepted:** Gold and layouts share the generator author's assumptions (see eval/README.md limitations); the structural axes are fixed per family so the per-axis rows for them repeat family results; one producer only.
- **Source:** made-now

### 2026-12-03 — Phase 3C baseline (parser 0.4.0-4, seed 1, 12 per family)
- **Decision:** Baseline recorded before any change driven by these cases: first `npm run eval -- --dev-only` on gen.dev (60 cases), below.
- **Why:** So later parser phases can be judged against it.
- **Alternatives considered:** None.
- **Tradeoff accepted:** A baseline on dev only; the single full run (incl. gen.test) is in eval/results/latest.md.
- **Source:** made-now

gen.dev, metrics below 1.0 (the other four are 1.000: name, email, phone, links.kinds):

```
  skills: 0.583 (n=60)
  sectionKinds: 0.571 (n=60)
  experience.count: 0.333 (n=60)
  experience.title: 0.161 (n=180)
  experience.organization: 0.156 (n=180)
  experience.start: 0.161 (n=180)
  experience.end: 0.161 (n=180)
  experience.bulletCount: 0.322 (n=180)
  projects.count: 0.683 (n=60)
  projects.title: 0.474 (n=78)
  projects.technologies: 0.474 (n=78)
  projects.bulletCount: 0.513 (n=78)
  education.count: 0.433 (n=60)
  education.institution: 0.368 (n=76)
  education.degree: 0.368 (n=76)
  education.field: 0.368 (n=76)
  education.start: 0.368 (n=76)
  education.end: 0.368 (n=76)
```

gen.dev per-axis breakdown (cell = score (n observations)):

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

### 2026-12-03 — Phase 4: small extraction rules that came out of the dev failures
- **Decision:** (1) Phone numbers may use middle dots and bullets as separators. (2) Skill items without a letter or digit ("---") and items whose last word is a category noun ("Programing Languages", "Tools and Languages") are dropped. (3) In a skills section, a two-segment line whose second segment is a comma list reads its first segment as a label, and continuation text in a multi-column bullet list attaches to the part to its left in the rows above. (4) "M/YYYY" is a year-month ("8/2022" -> 2022-08). (5) An institution is not cut at " at " when an institution word precedes it, loses a trailing ", City, ST", and keeps a short upper-case acronym after a dash ("University of X – UM"). (6) A degree line under an "Institution — Degree" header line is detail text, not a second entry. (7) A date range may start with up to three words when it ends in a dash and "Present". (8) A project title is split only at "|" or at a bold/regular change, never at " - ". (9) A "Contact" / "Links" / "Social" section is read like the header for contact details, and "/in/handle" is a LinkedIn link. (10) More role words (accountant, auditor, teacher...), "institution", and degree forms B.F.A., M.F.A., B.Arch, B.Des, LLB, LLM, B.Ed. (11) A non-bullet "Label: value" line before the first bullet of an experience entry is not a bullet. (12) The same applies to any plain line before the first marked bullet of an entry: it is description (`Block.lead`).
- **Why:** Each is a pattern of ordinary resumes, not of one template: dotted phone numbers, "Skills: ---" separators, label columns without colons, American M/YYYY dates, "University of Texas at Austin", "Org, City, ST", "Design - Subtitle" titles, "Supervisor: ..." lines on federal resumes. Dev cases fixed: anon (phone, project title), chrono (skills separator, organisation location, institution), creative (institution, degree and field), usajobs (end date, bullet count), resume2 (label, education count), abey and cjk (skills), modern (LinkedIn path), cjk (experience end, bullet count, project rows).
- **Alternatives considered:** Per-template exceptions (forbidden); listing "Programing" typos (a category-noun rule covers them); dropping every plain line before bullets in all entries (rejected: unmarked-bullet resumes keep plain lines as bullets, the lead rule only fires once a marked bullet follows).
- **Tradeoff accepted:** A real skill ending in "Tools" or "Languages" with at most three words is lost; a one-line description before the first bullet is not counted as a bullet; the "Label: value" rule can drop a genuine bullet written without a marker in the same position.
- **Source:** made-now

### 2026-12-03 — Phase 4: emoji are icon glyphs with their own warning
- **Decision:** Emoji (emoji-presentation characters, text-default characters followed by U+FE0F, ZWJ sequences, and words in a font whose name contains "emoji") are split off into words flagged `iconFont`, so `Line.text` leaves them out and `Line.rawText` keeps them. `PageLayout.emojiGlyphCount` counts them separately from `iconFont.glyphCount`, and the new warning `emoji_glyphs` ("Emoji were found; an ATS may read them as stray characters.") is raised when any page has one. `PARSER_VERSION` is `0.4.0-4`.
- **Why:** An ATS reads emoji as stray characters, exactly like icon fonts, and emoji in the text broke name and heading detection (creative: a leading emoji was part of the name and of every heading).
- **Alternatives considered:** Treating emoji as `icon_font_glyphs` (conflates two different advice messages); stripping them by regex only inside name and heading code (leaves them in every other field); matching `\p{Extended_Pictographic}` (would classify the check-mark and arrow bullets ✓ ➢ ► as emoji).
- **Tradeoff accepted:** A text-default symbol written without U+FE0F (a bare "✉" or "☎") is not an emoji and stays in the text unless its font is an icon font. Glyph positions inside a word that mixes emoji and letters are estimated in proportion to character count.
- **Source:** made-now

### 2026-12-03 — Phase 4: the name comes from the first plausible line when the largest line is not one
- **Decision:** `extractName` takes the largest line in the top zone of page 1 as before. If no candidate in it is a plausible name, it takes the first plausible line of the zone. Candidates lose leading non-letter glyphs and post-nominal credentials ("Jane Doe, CPA"), and a candidate containing an email, phone or URL, or a domain, is never a name. On a line with several segments, a segment directly above (same left edge) an email, phone or URL is a contact block and is skipped.
- **Why:** Dev cases chrono (name smaller than the rules and headings), cjk (contact block and name share one line) and creative (leading emoji). A name on its own line often has the email directly below it, so the contact-block rule applies to multi-segment lines only.
- **Alternatives considered:** Choosing the segment nearest the page centre (breaks left-aligned names with a centred location); using the previous size-only rule with a lower zone (still picks rules and headings).
- **Tradeoff accepted:** When the largest line is plausible but wrong (a large job title above a smaller name) the result is still wrong, as before. The credential list is a vocabulary and will miss rare ones.
- **Source:** made-now

### 2026-12-03 — Phase 4: entries without bold headers
- **Decision:** `groupEntries` starts a new entry at a non-bullet line with a right-aligned date or a short date range once the entry has a body; at a short line (at most 10 words, not ending in a full stop) whose gap above is at least 1.6 times the median line pitch and that is followed by a date line or a bullet within two lines, or is 1.5 pt larger than the body; and at a row of a table whose segments line up with the row above (three or more segments). Such a header runs on up to a standalone date line two lines below it. Plain lines before the first marked bullet go to `Block.lead` and are not bullets. In a table row, the first segment is the project title, the second its technologies, the rest its description. In education, an entry started by an "Institution — Degree" line keeps later degree lines as part of it.
- **Why:** Dev cases chrono, creative, modern (entries with a title line, an organisation line and a date line, bullets with or without markers, no bold), cjk (placeholder rows), resume2 (larger-but-regular titles) and usajobs (a "Supervisor:" line). A date, or space above a short line followed by a date or bullet, marks a header whatever the font.
- **Alternatives considered:** Treating a standalone date as an entry start (it would split the header from its title); requiring the gap alone (splits paragraphs and wrapped bullets); font size alone (headers and body are often the same size).
- **Tradeoff accepted:** Resumes that separate every bullet with a gap of 1.6 times the pitch or more and have short bullets followed by a date can split. A lone short line after a gap, followed by a bullet, becomes an entry header.
- **Source:** made-now

### 2026-12-03 — Phase 4: heading detection beyond text styling
- **Decision:** (a) Headings are looked up by a canonical form: normalised text, each word singularised, leading qualifiers removed ("recent", "relevant", "professional", "job", "related", "key", "technical"...). A compound heading ("Coursework / Skills", "Technical Skills, Language Skills, and Interests") takes the kind of its first known part when at least half its parts are known, and may be up to nine words long. The vocabulary gained project summary, extracurricular, qualifications, licenses, scholarships and similar phrases. (b) A known heading is accepted without bold, size or capitals when it is isolated (nothing above it in its column, or a gap above of at least 1.5 times the line pitch), centred alone on its row, or next to a rule line ("---", "___"); size counts as a cue from 1.1 times the body size. An unknown heading (kind `other`, only after a known one) is accepted with a rule line above it (or an underline below a line with space above it), an emoji or icon glyph at its start plus isolation, upper case plus isolation, or a size at least 2 pt and 15% above the body and larger than both neighbours when it does not directly follow another heading. (c) Rule lines belong to no section. Page-2-only content in two columns now gets headings through (b), because the line context is per page and column.
- **Why:** Dev cases cjk and usajobs (unlisted names), zlad (centred, 0.99 pt above the body), chrono (headings and "Additional Information" between "---" lines), creative (emoji-led, unstyled), modern (plain-text headings on page 2 of a two-column page), abey and resume2 (singular, compound and upper-case-only headings).
- **Alternatives considered:** Substring matching on keywords ("experience" anywhere in a line, which would take body text); a larger size threshold (misses 9 pt body with 10 pt headings); using drawn rules from the PDF operator list (not extracted today, so "followed by a rule" works only for text rules).
- **Tradeoff accepted:** An isolated line that is exactly a vocabulary phrase becomes a heading even in the body ("Projects" alone on a line). Unknown headings that are mixed-case, same-size and unadorned are still missed.
- **Source:** made-now

### 2026-12-03 — Phase 4: `npm run eval -- --dev-only`
- **Decision:** `runEval(dirs, { devOnly: true })` parses and scores only dev cases of all three roots, prints their metrics and failing fields, and writes nothing to `eval/results/`. Test cases are never parsed in that mode. The full `npm run eval` is run once per phase.
- **Why:** The rules say test cases are never inspected while tuning; one command that cannot print test numbers keeps tuning honest.
- **Alternatives considered:** A filter flag on the full run (would still compute test numbers); a separate script (two scoring paths to keep equal).
- **Tradeoff accepted:** Test regressions show only on the final full run.
- **Source:** made-now

### 2026-12-03 — Labelling rules for placeholder templates
- **Decision:** In `gold.json`, placeholder text is written as it appears when it could be a real value ("Your Name", "email@example.com") and omitted when it cannot ("Year", "MM YYYY", "xxx", masked numbers, "Your Degree and Course name"). Skills are every item of a `skills`-kind section, language and interest rows included, group labels excluded, comma lists split. Names exclude icons and post-nominal credentials. A titled section outside every kind is `other`; a heading outside the parser's vocabulary keeps the kind of its content. When a converter dropped bullet markers but each achievement is still its own line, each line is one bullet; unclear bullets are omitted.
- **Why:** The templates are mostly placeholders, and the labels must be decided from the document before seeing parser output. Fixed rules keep 16 cases consistent and make the judgement calls visible.
- **Alternatives considered:** Dropping placeholder-only templates (loses layout coverage); scoring placeholders like "Year" (rewards copying junk); excluding language rows from skills (inconsistent with templates whose only heading is "Skills").
- **Tradeoff accepted:** Some fields are judgement calls (the Yuan name, Word line-as-bullet counts, omitted ambiguous organizations) and are recorded in each case's `meta.json` notes.
- **Source:** made-now

### 2026-12-03 — Local template corpus in gitignored eval/local-only/, reported as its own group
- **Decision:** Sixteen public templates (five JobHire AI Word templates converted with LibreOffice, eleven Overleaf LaTeX templates) live in `eval/local-only/<id>/`, gitignored, with `redistributable: false`. They are scored as `local.dev` / `local.test` columns in `eval/results/latest.*`, with case ids and failing field names. `eval/LOCAL_CORPUS.md` (committed) describes them. The IIIT Guwahati, SLIET and NIT Warangal templates share a layout and are all in the test split. The dev-split regression test compares only cases present on disk.
- **Why:** Real template layouts stress the parser far more than the synthetic fixtures, but redistributing the PDFs has not been cleared, and other clones must still pass the tests.
- **Alternatives considered:** Committing the PDFs (licence terms unverified for these exact files); a separate results file for local cases (two places to read); keeping one layout family across splits (would leak that layout into dev).
- **Tradeoff accepted:** The `local` numbers in the committed results cannot be reproduced without re-collecting the templates, and KNOWN_FAILURES.md lines for local cases are unchecked in other clones.
- **Source:** made-now

### 2026-12-03 — Private results only in the terminal; unknown keys make a case invalid
- **Decision:** `eval/score.ts:runEval` writes `eval/results/` from corpus and local cases only; private aggregates and failing field names go to the terminal and nowhere else. The optional `eval/private/results/latest.json` is not written. `scoring.ts:validateCase` rejects unknown keys in `meta.json` and `gold.json` (top level and in entries), naming the key; invalid cases are skipped and listed. A test runs the scorer against a temporary private case and checks the result files.
- **Why:** Even aggregates of a handful of private cases can reveal facts about one resume, and the result files are committed. A misspelt gold key used to be silently unscored.
- **Alternatives considered:** Keeping private aggregates in the result files (previous behaviour); writing `eval/private/results/latest.json` (the loader would read `results/` as an invalid case folder, and the terminal already shows the numbers); warning on unknown keys instead of rejecting (easy to miss).
- **Tradeoff accepted:** Private scores are not kept anywhere between runs. `score.ts` now exports `runEval` and runs only as a script, behind an `import.meta.url` guard.
- **Supersedes:** the "private only as aggregates in the result files" part of "Scorer: per-field metrics with n, order-matched entries, no bootstrap".
- **Source:** made-now

### 2026-11-30 — Dev-split regression test uses an exact known-failures list
- **Decision:** `app/tests/eval.test.ts` scores every dev case and requires the set of failing (case, field) pairs to equal the dev lines of `eval/KNOWN_FAILURES.md` exactly (line format ``- `<case>` `<field>`: note``). Test-split cases are not part of the test.
- **Why:** A plain "dev scores 1.0" test would either hide parser findings or go red forever. An exact match makes both a fix and a new regression visible, and keeps the list honest.
- **Alternatives considered:** A subset check (hides new regressions); a JSON allowlist (a second place to keep in sync with the human-readable list).
- **Tradeoff accepted:** The Markdown file has a strict line format that the test parses.
- **Source:** made-now

### 2026-11-30 — Scorer: per-field metrics with n, order-matched entries, no bootstrap
- **Decision:** `app/eval/scoring.ts` normalises text (case-fold, collapse whitespace, strip trailing `. , ; : ! ?`) and phones (digits plus a leading `+`). Name, email and phone are exact; link kinds, skills, section kinds and project technologies are set F1 (both empty = 1, one empty = 0). Entries are matched by order; when the counts differ, every gold field of that section fails and the count error is reported. Every metric is a mean with its n. The parser's untitled `header` section is never scored. Dev, test and private are reported separately; private only as aggregates in the result files (superseded by "Private results only in the terminal; unknown keys make a case invalid").
- **Why:** The task asks for simple, explainable per-field numbers. With nine synthetic cases, confidence intervals would suggest precision the corpus does not have, so results carry n and an explicit "not a generalisation claim" line instead.
- **Alternatives considered:** Best-match alignment of entries (Hungarian or greedy, hides count and order errors); fuzzy string similarity (hard to interpret, rewards near misses); bootstrap intervals (meaningless at this n).
- **Tradeoff accepted:** One missing or extra entry fails every field of that section, including entries that were parsed correctly.
- **Source:** made-now

### 2026-11-30 — Evaluation corpus: per-case folders, hand-written gold, dev/test split, gitignored private cases
- **Decision:** Each case is `eval/corpus/<id>/{resume.pdf, gold.json, meta.json}`. In `gold.json` an omitted key is not scored, while `null` / `[]` mean "must be empty". `meta.json` records split, source, licence, attribution and redistributability. `eval/private/<id>/` has the same layout, is gitignored, and is scored as private. `npm run eval:init` writes drafts (`draft: true`) from parser output, which the scorer skips. The corpus is seeded with nine fixtures copied byte for byte from `app/tests/fixtures/`, labelled by hand from the generator source. `swapped`, `two_column` and `links` form the test split.
- **Why:** Gold must be independent of the parser, test cases must stay unexamined, and real resumes must never enter the repository. Copying the PDFs (instead of symlinking or regenerating) keeps each case self-contained and the bytes identical, since reportlab embeds timestamps.
- **Alternatives considered:** Labels mirroring the full `ParsedDocument` (couples labels to parser internals); symlinks to the fixtures (fragile on some platforms and archives); drafts counted as gold (confirmation bias).
- **Tradeoff accepted:** The PDFs are duplicated in the repository (about 90 KB). Every seeded case was also a development fixture, so the test split is not truly unseen.
- **Source:** made-now

### 2026-11-27 — Header/footer bands need isolation or repetition, not just position
- **Decision:** The fixed top/bottom 6% rule is replaced by a document-level pass, `layout.ts:markBands`, which runs after every page is extracted. A line is in a band only if (a) it sits in the outer 8% of the page and is separated from the body by blank space wider than 2.5 × the page's median line pitch, or (b) on multi-page documents, its digit-normalised text repeats within 3 pt of the same height on at least 2 pages (header if in the top half of the page, footer if in the bottom half). Line pitch is the median top-to-top distance between rows, where tops within 1 pt are merged so that two-column lines on one baseline count once; pages with fewer than 3 rows get no rule (a) bands. The page-number artifact rule is unchanged (a bare page number inside a band). `PageLayout` gains `linePitch`, and the band counts are filled in after the pass.
- **Why:** On a real single-page resume, the 6% rule flagged the name lines and the last two skills lines as header/footer, because the content ran close to the page edges.
- **Alternatives considered:** A smaller fixed band (any fixed fraction fails on a dense page); dropping bands entirely (loses real running headers and page numbers).
- **Tradeoff accepted:** A running header that sits close to the body on a single-page document is not detected. Rule (b) is only unit-tested, because no fixture within the 5-page limit repeats text.
- **Source:** made-now

### 2026-11-27 — Word bullet fonts are bullets, not icon fonts
- **Decision:** `ICON_FONT_RE` is now `/awesome|icon|material|glyph/i`. Fonts matching `/symbol|dingbat|wingding|zapf/i` (and not the icon pattern) are bullet fonts. In a bullet font, every single-glyph token becomes "•" (`words.ts:bulletFontText`), and a bullet-font fragment always forms a word of its own. Bullet fonts never count towards `iconFont` usage or the `icon_font_glyphs` warning.
- **Why:** Word and other editors draw list bullets in Symbol, Wingdings or ZapfDingbats. The old pattern turned those bullets into icon glyphs, removed them from the text and raised a false warning. pdf.js reports ZapfDingbats' filled circle as "n", so mapping by font is needed, not mapping by code point.
- **Alternatives considered:** Keeping Symbol as an icon font and special-casing U+F0B7 (misses the Wingdings and ZapfDingbats mappings).
- **Tradeoff accepted:** A single Greek letter set in Symbol (rare in resumes) becomes "•".
- **Source:** made-now

### 2026-11-27 — Link annotations read in memory; contact links come from the header only
- **Decision:** `extract.ts:linkAnnotations` reads `page.getAnnotations()` for `Link` annotations and keeps only `http(s)://` and `mailto:` targets. For each one it records the URL, the rect converted to the top-left origin, and a label: the text of the non-icon words whose centre lies inside the rect. Every annotation is listed in `ParsedDocument.links`. Contact links are built only from annotations that overlap header-section lines and from URLs written in those lines. A text URL and an annotation with the same target are merged (keeping the annotation URL). A `mailto:` is an email fallback, not a link. Links are classified as `linkedin` or `github` by host, as `portfolio` by label ("Portfolio", "Website", ...) or by static-hosting suffix (`.github.io`, `.vercel.app`, ...), and as `other` for everything else.
- **Why:** Many resumes show only "LinkedIn", "GitHub" or "Portfolio" as text, so annotations are the main source of links. Limiting contact links to the header stops a project's repository link from taking the GitHub slot. pdf.js parses annotations from the page dictionary, so no URL is ever opened.
- **Alternatives considered:** Using every annotation in the document for contact (project repository links leak in); classifying any personal domain as a portfolio (that would be a guess).
- **Tradeoff accepted:** A contact block placed outside the header (for example in a sidebar section) gives no phone or links. An email is still searched for in the whole document. An unlabelled personal domain is classified as `other`.
- **Source:** made-now

### 2026-11-27 — Field extraction: style and pairing first, keywords as tie-breaker, null over guesses
- **Decision:** Fields live in `app/src/core/fields/` as pure functions and become `ParsedDocument.resume`. Role versus organisation in an experience header is decided by two votes: style (bold suggests the organisation, italic the role) and pairing (the part on the line with the dates is the role, the part on the line with the location is the organisation). Agreement, or a single vote, decides. When the votes disagree or neither exists, role and organisation keywords break the tie. With a two-line header, the first part of each line is compared, and extra parts (a " | Team" suffix) only go to `header`. A single part is split on a comma only when one side is a role and the other an organisation. When nothing decides, `title` and `organization` stay null, `ambiguous` is true, the strings are kept in `header`, and `experience_header_ambiguous` is raised. New warning codes, all with fixed messages, are `no_name`, `no_contact`, `no_experience_section` and `experience_header_ambiguous`.
- **Why:** The main real layout (bold organisation + location, then italic role + dates) and its swapped variant (bold role + dates, then italic organisation + location) both have bold on line 1, so style alone is wrong for one of them. The pairing vote catches that disagreement, and keywords settle it. The Python reference trimmed closing parentheses and lost the role line; splitting now happens only outside brackets, and nothing is stripped from the ends except separators.
- **Alternatives considered:** Keywords first, as in the Python reference (wrong when titles lack keywords); position only ("first line = organisation", wrong for the swapped layout).
- **Tradeoff accepted:** Entries with no style or position contrast and no keywords stay ambiguous rather than guessed.
- **Source:** made-now

### 2026-11-27 — Entry boundaries from per-word bold, one companion line, wrapped bullets
- **Decision:** An entry starts only at a header line: a non-bullet line whose leading bold word run is followed by a separator (`|`, `–`, `—`, `@`, `at`, `,`), fills a bold first segment, or fills the first segment next to a right-aligned segment. A segment is right-aligned when its x1 is within 12 pt of the section's right edge, which is taken from the last segments of non-bullet multi-segment lines, so one overflowing bullet cannot move it. A bold run that ends with ":" is a label, not a header. At most one companion line (italic, or carrying a right-aligned segment, or a date only) joins the header. A non-bullet, non-header line directly after a bullet is that bullet's continuation and is joined with a space, whatever its indentation. In experience, a non-bold line with a right-aligned date after bullets starts a new entry that inherits the previous organisation (a second role at the same organisation). Bullet markers `• ● ▪ ◦ · ‣ ○ ■ □ ➢ ► ▸ ✓ ✔` (with or without a space) and `* – — -` (followed by whitespace) are stripped.
- **Why:** In the Python reference, "Title | tech" project headers (less than 60% bold overall) were absorbed as bullets, which collapsed three projects into one. A wrapped bullet that starts with a bold word must not start an entry, and a date alone must not split one.
- **Alternatives considered:** Line-level bold (60% of characters) as the header test (that was the Python failure); indentation-based continuation (Word and LaTeX indent wrapped lines differently).
- **Tradeoff accepted:** Unstyled resumes get one entry per section, headed by the section's first line. A plain line after a bullet that was meant as a new paragraph is joined to the bullet.
- **Source:** made-now

### 2026-11-27 — Education by vocabulary, skills by top-level splitting
- **Decision:** In education, each line's parts are assigned by degree or institution vocabulary first, then by style (a bold unknown is an institution, an italic unknown is a degree). A new entry starts when a line brings an institution or degree that the current entry already has, or when a bold-led line arrives after the current entry already has an institution. Degree and field are split on " in ". Scores are parsed into `{ raw, value, outOf }` (CGPA/GPA with "/ scale", percentages with `outOf` 100). "Completed July 2026" style notes set `end` and are kept in `notes`, and coursework bullets go to `notes`. In skills, "Label: a, b" lines (label of at most 4 words) become groups. A wrapped label line, recognised when the previous line ends with a separator or the new line is indented, is joined before splitting. Items are split on `, ; | • ·` outside brackets, and proficiency words and table headers are dropped. The bullet-continuation rule also applies in education (a wrapped coursework bullet stays one note) and to unlabelled skill bullets (joined before splitting).
- **Why:** The existing fixtures put the degree first with a non-bold institution, while the real layout puts the institution first, so neither style alone nor position alone works. Splitting outside brackets keeps "Dexie.js (IndexedDB)" and "PostgreSQL (with PostGIS, TimescaleDB)" whole.
- **Alternatives considered:** Starting education entries only at bold lines (fails on degree-first layouts).
- **Tradeoff accepted:** An institution name with no institution word and no bold styling is not recognised. Space-separated skill lists with no separators stay as one item.
- **Source:** made-now

### 2026-11-27 — CLI prints a summary by default; fixture generator takes names
- **Decision:** `npm run parse -- <file.pdf>` prints `{ resume, warnings, sections: [{ kind, title, lineCount }], layout }`. `--full` prints the whole `ParsedDocument`. `tools/make_fixtures.py` accepts fixture names and writes only those files.
- **Why:** The full output (words and lines) is too long to read in a terminal. reportlab embeds timestamps, so regenerating every fixture would change the bytes of committed files that did not need to change.
- **Alternatives considered:** A separate `summarize` script (one more entry point).
- **Tradeoff accepted:** None of note.
- **Source:** made-now

### 2026-11-27 — Pivot to a browser-only TypeScript app; Python parser frozen as reference
- **Decision:** The product becomes a static Vite + React + TypeScript app with no server. Parsing runs in a Web Worker in the browser. The Phase 1 Python package moves to `reference/python/` (plain `mv`), is frozen, and gains only `KNOWN_ISSUES.md`, which lists the failures seen on a real LaTeX-style resume as the baseline the port must beat.
- **Why:** With no server, resume data cannot leave the device, which makes privacy structural instead of a policy. The app can also be hosted on Vercel or GitHub Pages at no running cost.
- **Alternatives considered:** Keeping FastAPI and adding a frontend (resumes would still be uploaded); Pyodide in the browser (heavy download, slow start-up); deleting the Python code (we would lose the behavioural reference and its tests).
- **Tradeoff accepted:** The parser is rewritten in TypeScript, and two implementations exist for a while. The Python service's in-memory upload handling is no longer used.
- **Source:** made-now

### 2026-11-27 — pdf.js for extraction; real font names via operator list + commonObjs
- **Decision:** Use `pdfjs-dist` (Apache-2.0). Open documents with `fontExtraProperties: true`. Call `page.getOperatorList()` before `getTextContent()`, then read each item's font from `page.commonObjs` (`name` with the subset prefix stripped, plus pdf.js' own `bold`/`italic`/`black` flags). Bold and italic come from the font name or from those flags.
- **Why:** `getTextContent().styles` only gives generic families ("sans-serif"), so bold/italic detection needs the real font name. Verified in the Node legacy build: without `fontExtraProperties`, `name` is undefined even after the operator list has run. The same operator list also gives a cheap image count.
- **Alternatives considered:** Parsing font dictionaries ourselves (duplicates pdf.js); `styles[].fontFamily` (no weight information); pdf-lib or other libraries (no text-geometry API).
- **Tradeoff accepted:** `getOperatorList()` decodes images, which costs time and memory on image-heavy PDFs. The browser bundle includes pdf.js, about 1.6 MB for the worker chunk.
- **Source:** made-now

### 2026-11-27 — Word breaks from horizontal gaps (WORD_GAP_FACTOR = 0.25)
- **Decision:** Each pdf.js text item is split on whitespace into fragments, with positions estimated in proportion to character count. Fragments are grouped into rows by vertical overlap and sorted by x. Adjacent fragments join into one word only when the gap between them is below `WORD_GAP_FACTOR` (0.25) × font size (`app/src/core/words.ts`). Whitespace inside an item always breaks. A whitespace-only item between two fragments (pdf.js' own gap marker, e.g. at a font change) breaks once the real gap is at least `SPACED_GAP_FACTOR` (0.1) × size. A change between icon-font and text glyphs always breaks. Overprinted duplicates (fake bold) are dropped and marked bold.
- **Why:** LaTeX-style PDFs position words with moves and no space glyphs, which glued words together in the Python parser. Letter gaps from kerning and tracking sit well below 0.1 × size, and ordinary word gaps are 0.25–0.4 × size. TeX can shrink a space to about 0.22 em in tightly justified lines; those fall under 0.25, so pdf.js' whitespace markers with the 0.1 floor catch them (tested with regular "by" followed by bold "40%" at 0.22 em). Icons often sit about 1 pt from their label, so a gap rule alone would merge them.
- **Alternatives considered:** Trusting pdf.js' inserted spaces only (no control over the threshold, and items split across fonts are not merged); a fixed point tolerance like pdfplumber's `x_tolerance=2` (does not scale with font size; this is what caused the glued words).
- **Tradeoff accepted:** Positions inside a multi-word item are estimates. A gap below 0.25 em with no pdf.js marker still joins words, and `missing_spaces_suspected` is the safety net for that. Passing the fixtures does not prove that a real LaTeX resume is fixed: pdf.js' own item merging restores most of the spacing in `positional_gaps.pdf`, so the gap rule is exercised mainly by its mixed-font line and the unit tests.
- **Source:** made-now

### 2026-11-27 — Icon fonts flagged by name; text excludes them, rawText keeps them
- **Superseded by:** Word bullet fonts are bullets, not icon fonts (Symbol and dingbat fonts are no longer icon fonts; the rest still holds)
- **Decision:** Words from fonts whose names match `/awesome|icon|symbol|dingbat|material|glyph/i` get `iconFont: true`. `Line.text` and segments exclude them, and `Line.rawText` includes them. Each page records only the icon glyph count and the icon font names, never the glyphs. An `icon_font_glyphs` warning with a fixed message is raised.
- **Why:** In the Python parser, icon glyphs leaked into contact text as `#` and `§`. Font names are the only reliable signal, because icon glyphs map to arbitrary code points.
- **Alternatives considered:** Filtering by private-use code points (misses icon fonts mapped to ASCII, which is exactly the observed failure); dropping icon glyphs entirely (the ATS phase needs to know they exist).
- **Tradeoff accepted:** The regex also matches `Symbol` and `ZapfDingbats`, which many resumes use only for bullet glyphs. Those bullets disappear from `text` and trigger the warning.
- **Source:** made-now

### 2026-11-27 — Lines carry segments with their own style
- **Decision:** Each line has `segments`: runs split at gaps wider than max(10 pt, 1.2 × size), each with `x0`, `x1`, `text` and its own `bold`/`italic` (60% of characters). Line-level `bold`/`italic` keep the Python rule (60% of the whole line's characters).
- **Why:** Phase 2B must tell a left-aligned organisation (bold) or role (italic) from right-aligned location or dates on the same baseline. In the aligned fixture, an organisation line with a regular location falls below 60% bold overall.
- **Alternatives considered:** Splitting such lines into two lines (breaks the line = baseline model and the Python parity); style on lines only (loses the left/right distinction).
- **Tradeoff accepted:** The output carries some redundancy (words, segments and line text).
- **Source:** made-now

### 2026-11-27 — Letter-spaced headings keep their word boundaries
- **Decision:** When every token on a line is a single character, letters are grouped into words wherever the gap exceeds 1.8 × the median letter gap. Text with double spaces is split the same way. As a last resort, a lookup of vocabulary phrases with spaces removed is used.
- **Why:** The Python `normalize_heading` joined "W O R K  E X P E R I E N C E" into "workexperience", which matched nothing.
- **Alternatives considered:** The compact lookup only (works for classification but loses the readable title).
- **Tradeoff accepted:** Letter-spaced headings with uniform spacing across word breaks get a title without spaces, although they are still classified.
- **Source:** made-now

### 2026-11-27 — Core is environment-agnostic; pdf.js is injected
- **Decision:** `app/src/core` imports no pdf.js and has no DOM types (checked by `tsconfig.core.json` with `lib: ["ES2023"]`, `types: []`). Callers pass the pdf.js module, which must match the structural `PdfjsLib` interface. The worker, the CLI and the tests all pass the legacy build (`pdfjs-dist/legacy/build/pdf.mjs`). In the worker, `legacy/build/pdf.worker.min.mjs` is imported and exposed as `globalThis.pdfjsWorker`, so pdf.js runs in the same thread (its "fake worker") with no nested worker and no script fetch. Documents are opened with `isEvalSupported: false`, `useWorkerFetch: false` and `disableFontFace: true`, and no font, CMap or wasm URLs. Core passes pdf.js a copy of the bytes and always destroys the loading task.
- **Why:** The pdf.js v6 modern build relies on very new built-ins (`Promise.try`, `Uint8Array.prototype.toHex` and `Map.prototype.getOrInsertComputed`), which many current browsers and Node 22 lack. It failed under Node even with the first two polyfilled. The legacy build polyfills them. The structural interface keeps core free of pdf.js imports and avoids nominal class-type clashes between builds. Leaving the URLs unset means pdf.js has nothing to fetch.
- **Alternatives considered:** The modern build in the browser (smaller, but breaks on browsers without those built-ins); a nested pdf.js worker from a URL (an extra fetch and `worker-src` complexity).
- **Tradeoff accepted:** The worker chunk is about 1.75 MB unminified. The fake-worker setup was checked under Node with the legacy build and with `fetch` stubbed to throw: it parsed `aligned.pdf` with 0 fetch attempts. No real browser has run the worker yet. Without CMap data, CJK text in some PDFs may not extract.
- **Source:** made-now

### 2026-11-27 — CSP as a build-time meta tag; source scan as the main no-network guard
- **Decision:** A Vite plugin (`apply: "build"`) injects a CSP meta tag containing `default-src 'self'`, `script-src 'self'`, `connect-src 'none'` and `worker-src 'self' blob:`. A Vitest test scans `app/src` (and `index.html`) for `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` and `EventSource`.
- **Why:** In dev mode, the meta CSP would block Vite's inline React-refresh preamble and the HMR websocket. A document's meta CSP does not govern a same-origin worker, which takes its policy from its own response headers.
- **Alternatives considered:** CSP via hosting headers (`vercel.json`); this is not added yet because the host is not fixed.
- **Tradeoff accepted:** The worker is covered by the source scan and the pdf.js options, not by CSP. The bundled pdf.js still contains fetch code paths (URL loading and font data) that our options never reach. Add a CSP response header when deploying.
- **Source:** made-now

### 2026-11-27 — Table detection deferred to the ATS phase
- **Decision:** Phase 2A records column count, gutter x, header/footer band line counts, image count and icon-font usage per page, but does not detect tables. The Python `in_table` handling (table words as reading-order barriers, never headings) is not ported yet.
- **Why:** pdf.js has no table finder, and a correct one (ruling lines from the operator list plus text alignment) belongs with the ATS checks that consume it.
- **Alternatives considered:** Porting pdfplumber's ruling-line table finder now (large, and out of the 2A scope).
- **Tradeoff accepted:** Table cells are read row by row as ordinary lines, and a table cell containing a vocabulary word could be taken as a heading.
- **Source:** made-now

### 2026-11-27 — Limits and errors for the TypeScript parser
- **Decision:** The limits are 10 MB and 5 pages. Typed `ParseError` codes with fixed messages are `empty` (0 bytes, or 0 pages), `not_pdf` (no `%PDF-` in the first 1024 bytes), `too_large`, `too_many_pages`, `encrypted` (pdf.js `PasswordException`) and `invalid_pdf` (any other pdf.js failure; its text is never passed through). A PDF with pages but no text is not an error; it gets the `no_text` warning.
- **Why:** The limit was raised from the Python version's 5 MB because parsing is local now, so no server resources are at stake. Size and magic bytes are checked before pdf.js sees the data.
- **Alternatives considered:** Rejecting every encrypted PDF as Python did (pdf.js opens owner-password-only PDFs fine, and those are common exports).
- **Tradeoff accepted:** PDFs encrypted only with an owner password are parsed, not rejected.
- **Source:** made-now

### 2026-11-27 — App toolchain: Vite, React, TypeScript 7 strict, Vitest, Biome, npm
- **Decision:** Use Vite 8, React 19, TypeScript 7 (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `moduleResolution: "bundler"`), Vitest 5 run with `--no-file-parallelism` and one worker, Biome 2 for lint and format, and tsx for the CLI.
- **Why:** These are the current stable versions. Biome replaces ESLint and Prettier with one fast, light binary, which matters on a low-RAM machine.
- **Alternatives considered:** ESLint + Prettier (more dependencies and more memory).
- **Tradeoff accepted:** Biome has fewer rules than the ESLint ecosystem. TypeScript 7 drops some legacy options.
- **Source:** made-now

### 2026-11-27 — Fixtures generated by a Python script reusing the reference factory
- **Decision:** `tools/make_fixtures.py`, run with `uv run --project reference/python`, writes the committed fixtures to `app/tests/fixtures/`. It reuses the three Phase 1 fixtures from `pdf_factory.py` and adds `positional_gaps.pdf` (every word and letter drawn separately, with no space characters in the content stream; this is asserted when the file is generated) and `aligned.pdf` (bold organisation plus right-aligned location, italic role plus right-aligned dates, a contact line in a font embedded as `FontAwesome`, which is reportlab's bundled Vera with its PostScript name renamed, and a small generated raster image to exercise image counting). It also writes small encrypted, six-page and blank fixtures. The over-size PDF is built inside the test instead of being committed.
- **Why:** The TypeScript tests then use the same synthetic resumes as the Python reference, and reportlab gives exact control over glyph placement.
- **Alternatives considered:** Generating PDFs in TypeScript with pdf-lib (an extra dependency, and the Phase 1 fixtures would have to be rewritten).
- **Tradeoff accepted:** Regenerating the fixtures needs the Python environment. The fixtures are committed binaries.
- **Source:** made-now

### 2026-11-27 — Layout signals recorded, ATS checks deferred
- **Superseded by:** Header/footer bands need isolation or repetition, not just position (for the TypeScript parser's band rule; still accurate for `reference/python/`)
- **Decision:** Phase 1 records per-page column count, table count, image count and line counts in the top/bottom 6% bands (`PageLayout`), but makes no ATS judgements.
- **Why:** The task limits Phase 1 to the parser; later phases need these signals and they are cheap to collect during extraction.
- **Alternatives considered:** Computing ATS warnings now (out of scope); recording nothing (would force a second extraction pass later).
- **Tradeoff accepted:** The 6% band is a positional proxy, because PDFs have no real header/footer concept.
- **Source:** made-now

### 2026-11-27 — Experience title/organisation split by keyword, then position
- **Superseded by:** Field extraction: style and pairing first, keywords as tie-breaker, null over guesses (for the TypeScript parser; still accurate for `reference/python/`)
- **Decision:** Header parts of an entry are classified with title keywords (engineer, intern, ...) and organisation evidence (strong: legal suffixes like Inc/Ltd/Pvt; weak: sector words like software/labs). Remaining slots fall back to the "Title, Org" order.
- **Why:** There is no layout-independent signal for which part is the title; keywords cover common cases, and sector words alone ("Software Engineer") must not mark an organisation.
- **Alternatives considered:** Pure position (wrong for "Org | Title" resumes); NER model (no heavy ML in Phase 1).
- **Tradeoff accepted:** With no keywords present, the positional fallback can still swap title and organisation, or take a location as the organisation.
- **Source:** made-now

### 2026-11-27 — Headings need vocabulary match plus a typographic cue
- **Decision:** A line is a heading when its whole normalised text is in the vocabulary and it is bold, larger than body text, uppercase or ends with ":". Unstyled documents accept vocabulary matches alone. Unknown styled headings become `other`, but only after a known heading (so the name line is never a section).
- **Why:** Vocabulary words ("Leadership", "Tools") also appear as plain body text inside sections.
- **Alternatives considered:** Vocabulary only (false splits in skills lists); typography only (job titles are bold too).
- **Tradeoff accepted:** Headings set in plain body style in an otherwise styled resume are missed.
- **Source:** made-now

### 2026-11-27 — Column detection by gutter search over text runs
- **Decision:** For each page, scan x positions in the middle 50% for a vertical band that few rows of text cross, with enough rows and at least 20% of words on each side. Rows that genuinely span the gutter (full-width header, table rows) act as barriers; between barriers the left column is emitted before the right. Words are assigned to columns before being grouped into lines.
- **Why:** Deterministic, no dependencies, handles the common "full-width header + two columns" layout, and keeps right-aligned dates in one-column resumes from looking like a second column.
- **Alternatives considered:** pdfplumber/pdfminer layout analysis (`LAParams` text boxes; less predictable ordering across columns); k-means on x0 (needs k, sensitive to indentation).
- **Tradeoff accepted:** At most two columns per page; a short element on the right of a header row is read after the left column of that block.
- **Source:** made-now

### 2026-11-27 — Uploads parsed in memory with python-multipart, not UploadFile
- **Superseded by:** Pivot to a browser-only TypeScript app; Python parser frozen as reference (still accurate for `reference/python/`)
- **Decision:** `/parse` takes the raw `Request`, streams the body with a byte cap, and feeds python-multipart's `MultipartParser` with callbacks that write into a `bytearray`.
- **Why:** Starlette's form parser (behind `UploadFile`/`request.form()`) spools file parts over 1 MB to a temporary file on disk, which breaks the in-memory-only privacy rule for files up to the 5 MB limit. Streaming also lets oversize uploads be rejected before they are fully read.
- **Alternatives considered:** `UploadFile` (writes to disk); raising Starlette's `spool_max_size` (global mutable class attribute, easy to regress); `await request.body()` (reads unbounded bodies into memory before checking size).
- **Tradeoff accepted:** The OpenAPI request schema is declared by hand (`openapi_extra`), and multipart handling is our code to maintain.
- **Source:** made-now

### 2026-11-27 — pdfplumber for PDF extraction
- **Superseded by:** Pivot to a browser-only TypeScript app; Python parser frozen as reference (still accurate for `reference/python/`)
- **Decision:** Use pdfplumber (on pdfminer.six) with `unicode_norm="NFKC"`, opened from `BytesIO`; never `repair=True`.
- **Why:** Gives per-word bounding boxes, font names and sizes, table finding and link annotations, pure Python, light on memory. `repair=True` shells out to ghostscript, which writes temp files.
- **Alternatives considered:** PyMuPDF (AGPL licence, conflicts with MIT distribution); pypdf (no reliable word geometry).
- **Tradeoff accepted:** Slower than PyMuPDF on large files; no OCR for scanned resumes.
- **Source:** made-now

### 2026-11-27 — Python 3.12 + uv, FastAPI, src layout
- **Superseded by:** Pivot to a browser-only TypeScript app; Python parser frozen as reference (still accurate for `reference/python/`)
- **Decision:** Backend is a uv-managed src-layout package `resume_lens`, Python pinned to 3.12 (`.python-version`, `requires-python <3.13`), FastAPI + uvicorn, ruff + pytest, reportlab only as a dev dependency for synthetic fixtures.
- **Why:** Required by the Phase 1 brief; src layout keeps tests honest about the installed package.
- **Alternatives considered:** None (specified).
- **Tradeoff accepted:** Starlette now warns that `httpx` with its TestClient is deprecated in favour of `httpx2`; httpx kept as specified.
- **Source:** made-now
