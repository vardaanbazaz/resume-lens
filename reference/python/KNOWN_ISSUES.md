# Known issues (frozen reference)

The Python parser in this directory is frozen. It is kept as a behavioural reference for the
TypeScript port in `app/` and is no longer developed. Its 59 tests still pass on the synthetic
fixtures, but a manual run on a real LaTeX-style resume (single column, right-aligned dates,
icon-font contact line) showed the failures below. No personal data from that run is recorded
here; the failures are described generically.

These failures are the baseline the TypeScript port must beat.

## Extraction

1. **Words glued together.** The PDF positions each word with explicit moves instead of drawing
   space glyphs. pdfplumber's `extract_words(x_tolerance=2)` treats gaps narrower than its
   tolerance as part of one word, so long stretches of text came out as single tokens with no
   spaces ("Builtatelemetryservice...").
2. **Icon-font glyphs leaked into the contact line.** Glyphs from an icon font (FontAwesome-style
   phone, mail and profile icons) were extracted as ordinary characters such as `#` and `§` and
   ended up inside the contact text. Nothing marked them as icons.

## Experience

3. **Organisation captured as the job title, real role line lost.** The layout puts the
   organisation (bold, left) and location (right-aligned) on one line, then the role (italic,
   left) and dates (right-aligned) on the next. The parser took the organisation line as the
   title and did not use the role line as the title.
4. **Closing parentheses trimmed.** A role such as "Engineering Intern (Internship)" came out as
   "(Internship" because trailing punctuation was stripped from the split parts.

## Education

5. **Institution null and year span lost.** When the institution heading line also carries the
   dates on the right, the institution was not recognised and the start/end years were dropped.

## Projects

6. **Three projects collapsed into one.** The second and third project header lines were absorbed
   as bullets of the first project, so only one project entry was produced.

## Warnings

7. **No warning for any of the above.** The parser returned a confident-looking result with no
   warning about missing spaces, icon glyphs or suspicious entries.
