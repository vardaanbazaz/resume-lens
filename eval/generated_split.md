# Generated corpus: dev/test split (frozen)

Decided before the parser was run on any generated case. Written 2026-12-03 together with
`tools/gen_resumes.py`; once committed this split is frozen. A change to it is a new decision in
decisions.md, never an edit here.

Rule: whole families go to dev or test, never mixed. Three families are held out as test. Each
test family differs from every dev family in at least one structural axis (the axis is named
below). `meta.json` of each case carries `split` and `family`; the generator takes both from the
table below, so a case cannot move between splits.

| family | split | columns | heading style | entry header | name placement | structural axis no dev family shares |
|---|---|---|---|---|---|---|
| classic | dev | single | bold caps + drawn rule | bold title, right-aligned date, org below | top left | |
| smallcaps | dev | single | small caps, no rule | plain unbolded lines | top left | |
| letterspaced | dev | single | letter-spaced bold + text rule | title / org / date stacked | top centred | |
| twocolumn | dev | two equal columns | plain bold | bold title, right-aligned date, org below | top left | |
| bigplain | dev | single | larger regular weight, no caps, no rule | title / org / date stacked | top centred | |
| sidebar | test | tinted left sidebar (contact, skills, education) + main column | bold caps + drawn rule | bold title, right-aligned date | in the sidebar | sidebar layout, name in sidebar |
| table | test | single | bold caps on a tinted band | table rows (date, title, organisation columns, ruled grid) | header band | table-based entries, header band |
| centred | test | single | centred bold caps between drawn rules | title / org / date stacked, centred | top centred | centred headings between drawn rules |

Reason for these three test families: they are the layouts a heading-and-entry heuristic written
against single-column left-aligned resumes is least likely to have been tuned on, so they measure
generalisation to a different structure and not a different wording. The dev families cover the
structure the parser author already knows (single column, two columns, several heading and entry
styles), which is where per-axis diagnosis is useful.

Within a family, the per-case axes (date format, "Present" word, bullet glyph, heading synonyms,
section order, missing sections, icons, entry and bullet counts, page count) vary per case with
the seed, so every family spans them; only the structural axes above are fixed per family.

Fixed generation parameters used for the committed baselines: `--seed 1 --per-family 12`.
