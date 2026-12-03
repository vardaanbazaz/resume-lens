# Local corpus (eval/local-only/)

Sixteen public resume templates, filled with their own placeholder text, labelled by hand from
the PDF (text and page images), never from parser output. They live in the gitignored
`eval/local-only/<id>/` and are scored as the `local` group in `eval/results/latest.*`.

PDFs and labels are not distributed; re-collect the templates from their original pages to reproduce these numbers.

The Word templates come from `jobhire-ai/jobhireai-resume-templates` (MIT, Copyright (c) 2025
JobHire AI) and were converted from DOCX to PDF with LibreOffice 26.2.7.3, with fonts
substituted. The LaTeX templates come from Overleaf. The licence column is the licence as stated
in the downloaded file's name (for the Word templates, in the source repository). `redistributable`
is `false` in every `meta.json` because redistribution of these exact PDFs has not been checked.

| id | template | source | licence as stated | layout | split |
|---|---|---|---|---|---|
| `tpl-chrono` | Chronological resume template | word | MIT | single column, emoji contact icons, no bullet markers, 2 pages | dev |
| `tpl-creative` | Creative resume template | word | MIT | single column, emoji icons on name and headings, 2 pages | dev |
| `tpl-modern` | Modern Resume | word | MIT | two columns with sidebar, content on page 2 of 2 | dev |
| `tpl-harvard` | Harvard resume template | word | MIT | single column, right-aligned dates, placeholder-only | test |
| `tpl-twocol` | Two-Column Resume | word | MIT | two columns from a table, blank page 2 | test |
| `tpl-abey` | Abey Resume Template | overleaf | CC BY 4.0 | single column, icon glyphs, annotation-only links | dev |
| `tpl-anon` | Anon Resume | overleaf | CC BY 4.0 | single column, middle-dot bullets | dev |
| `tpl-zlad` | Resume (plain template, placeholder name) | overleaf | CC BY 4.0 | single column, centred headings | dev |
| `tpl-resume2` | Resume (second file of that name) | overleaf | CC BY 4.0 | two columns | dev |
| `tpl-cjk` | resume template (CJK support) | overleaf | CC BY 4.0 | single column, CJK glyphs, three-part header | dev |
| `tpl-usajobs` | USAJobs Federal Resume | overleaf | LPPL 1.3c | single column, 2 pages, references table | dev |
| `tpl-iiitg` | IIIT Guwahati Resume | overleaf | CC BY 4.0 | logo header, icon glyphs, annotation-only links | test |
| `tpl-sliet` | SLIET Punjab Resume Template | overleaf | CC BY 4.0 | logo header, icon glyphs, annotation-only links | test |
| `tpl-nitw` | NIT Warangal Resume | overleaf | CC BY 4.0 | logo header, icon glyphs, annotation-only links | test |
| `tpl-yuan` | Yuan's Resume Template | overleaf | MIT | left-column headings | test |
| `tpl-mbzuai` | MBZUAI Resume Template | overleaf | CC BY 4.0 | single column, 2 pages, date-first entries | test |

`tpl-iiitg`, `tpl-sliet` and `tpl-nitw` are one layout family and are kept together in the test
split, so the dev split cannot leak that layout into the test numbers.

Placeholder values that cannot be real ("Year", "MM YYYY", "xxx", masked numbers such as
`555-3***`, "Your Degree and Course name") are omitted from the gold labels, so they are not
scored. Section kinds, entry counts, bullet counts, link kinds, skills and real dates are kept
where the document has them. Each case's `meta.json` notes the stress it adds.
