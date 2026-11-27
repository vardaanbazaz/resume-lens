/** Summary text and one-entry-per-line lists (publications, certifications). */

import type { Line, ListEntry } from "../models";
import { parseDateRange, parseSingleDate } from "./dates";
import { bulletItems } from "./text";

/** Summary paragraph(s): wrapped lines rejoined; separate bullets on separate lines. */
export function extractSummary(lines: Line[]): string | null {
  const items = bulletItems(lines, true);
  if (items.length === 0) return null;
  return items.map((i) => i.text).join("\n");
}

/** Last date written in the text (the end of a range, else the last single date). */
function dateOf(text: string): string | null {
  const range = parseDateRange(text);
  if (range) return range.end;
  let last: string | null = null;
  let rest = text;
  for (let m = parseSingleDate(rest); m; m = parseSingleDate(rest)) {
    last = m.end;
    rest = rest.slice(m.index + m.length);
  }
  return last;
}

/** One entry per line (a bullet's wrapped continuation stays with it), with a date if found. */
export function extractList(lines: Line[]): ListEntry[] {
  return bulletItems(lines).map((i) => ({ text: i.text, date: dateOf(i.text) }));
}
