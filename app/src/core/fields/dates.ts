/**
 * Dates and date ranges as written on resumes: "Jan 2026 – Jun 2026", "2022 – 2026",
 * "05/2021 - Present", "Sept. 2020 to Current". Values are normalised to "YYYY-MM", "YYYY" or
 * "present".
 */

const MONTH_NUMBERS: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|" +
  "sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const YEAR = "(?:19|20)\\d{2}";
const DATE = `(?:${MONTH}\\s*['’,]?\\s*${YEAR}|(?:0?[1-9]|1[0-2])\\s*[/.]\\s*${YEAR}|${YEAR})`;
const PRESENT = "(?:present|current(?:ly)?|now|ongoing|till\\s+date|to\\s+date|today)";
const RANGE_SEP = "\\s*(?:–|—|-|−|to|until|till)\\s*";

const RANGE_RE = new RegExp(
  `(?<![\\p{L}\\p{N}/.])(${DATE})${RANGE_SEP}(${DATE}|${PRESENT})(?![\\p{L}\\p{N}/])`,
  "iu",
);
const SINGLE_RE = new RegExp(`(?<![\\p{L}\\p{N}/.])(${DATE})(?![\\p{L}\\p{N}/])`, "iu");
const PRESENT_RE = new RegExp(`^${PRESENT}$`, "i");
const YEAR_RE = new RegExp(`(?<!\\d)${YEAR}(?!\\d)`, "g");

/** "Jan 2026" -> "2026-01", "05/2021" -> "2021-05", "2022" -> "2022", "Present" -> "present". */
export function normalizeDate(text: string): string | null {
  const t = text.trim().toLowerCase();
  if (PRESENT_RE.test(t)) return "present";
  const year = /((?:19|20)\d{2})/.exec(t)?.[1];
  if (!year) return null;
  const month = /^([a-z]{3})/.exec(t)?.[1];
  if (month && MONTH_NUMBERS[month] !== undefined) {
    return `${year}-${String(MONTH_NUMBERS[month]).padStart(2, "0")}`;
  }
  const numeric = /^(\d{1,2})\s*[/.]/.exec(t)?.[1];
  if (numeric) return `${year}-${numeric.padStart(2, "0")}`;
  return year;
}

export interface DateMatch {
  start: string | null;
  end: string | null;
  raw: string;
  index: number;
  length: number;
}

/** Up to three words, a dash, "Present": a range whose start is not a numeric date. */
const OPEN_RANGE_RE = new RegExp(
  `^(?:\\p{L}+\\s+){0,2}\\p{L}+\\s*(?:–|—|-)\\s*(${PRESENT})$`,
  "iu",
);

/** First date range in `text`, or null. */
export function parseDateRange(text: string): DateMatch | null {
  const m = RANGE_RE.exec(text);
  if (!m) {
    const open = OPEN_RANGE_RE.exec(text.trim());
    if (!open) return null;
    return {
      start: null,
      end: "present",
      raw: text.trim(),
      index: text.indexOf(text.trim()),
      length: text.trim().length,
    };
  }
  return {
    start: normalizeDate(m[1] ?? ""),
    end: normalizeDate(m[2] ?? ""),
    raw: m[0].trim(),
    index: m.index,
    length: m[0].length,
  };
}

/** First single date (month + year, mm/yyyy or a bare year) in `text`; start = end. */
export function parseSingleDate(text: string): DateMatch | null {
  const m = SINGLE_RE.exec(text);
  if (!m) return null;
  const value = normalizeDate(m[1] ?? "");
  return { start: value, end: value, raw: m[0].trim(), index: m.index, length: m[0].length };
}

/** A range if there is one, else a single date. */
export function parseAnyDate(text: string): DateMatch | null {
  return parseDateRange(text) ?? parseSingleDate(text);
}

/** Bare years in order ("2016 2020" -> ["2016", "2020"]). */
export function yearsIn(text: string): string[] {
  return text.match(YEAR_RE) ?? [];
}

/** Text with the matched date removed and spacing tidied. */
export function withoutMatch(text: string, m: DateMatch): string {
  return `${text.slice(0, m.index)} ${text.slice(m.index + m.length)}`.replace(/\s+/g, " ").trim();
}

/** Is the text only a date (range), optionally with words like "Expected" or "Completed"? */
export function isDateOnly(text: string): boolean {
  const m = parseAnyDate(text);
  if (!m) return PRESENT_RE.test(text.trim());
  const rest = withoutMatch(text, m)
    .replace(/\b(expected|completed|graduated|graduating|since|from|until|ongoing)\b/gi, "")
    .replace(/[\s()|,:–—-]+/g, "");
  return rest === "";
}
