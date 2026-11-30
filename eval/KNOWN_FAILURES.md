# Known failures

Parser failures found by `npm run eval`. They are recorded here and left alone: the parser is
never changed just to raise a score. Fix them in a parser change of their own.

Format (read by `app/tests/eval.test.ts`): one line per failing field, exactly
``- `<case id>` `<field>`: <note>``. For dev cases, the test requires the set of failing
(case, field) pairs to match this list exactly, so both a fix and a new regression turn it red.
Test-split lines are informational only; per eval/README.md, test cases are not inspected, so
their notes give no diagnosis.

## Dev split

None at parser version `0.3.0-2b`.

## Test split (not inspected)

- `swapped` `experience[2].title`: fails (not inspected; test split).
- `swapped` `experience[2].organization`: fails (not inspected; test split).
- `two_column` `education[0].degree`: fails (not inspected; test split).
- `two_column` `education[0].field`: fails (not inspected; test split).
