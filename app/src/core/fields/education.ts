/**
 * Education entries: {institution, degree, field, dates, score, notes}.
 *
 * Main layout: line 1 = institution (bold, left) + years (right); line 2 = italic degree +
 * right-aligned note ("CGPA: 8.1/10", "Completed July 2026"). Degree-first layouts work too,
 * because parts are assigned by degree / institution vocabulary before style. A new entry
 * starts when a line brings a slot the current entry already has (a second institution or
 * degree), or at a bold-led header once the current entry has an institution.
 */

import type { EducationEntry, Line, Score } from "../models";
import { parseAnyDate, parseDateRange, withoutMatch, yearsIn } from "./dates";
import {
  geometryOf,
  headerParts,
  isHeaderLine,
  leftText,
  partStyles,
  rightSegment,
  type SectionGeometry,
} from "./entries";
import { splitTopLevel, splitTrailingLocation, squash, stripBullet, trimSeparators } from "./text";

const DEGREE_RE =
  /\b(?:b\.?\s?tech|m\.?\s?tech|b\.?\s?e\.?(?=\s|$|,)|m\.?\s?e\.?(?=\s|$|,)|b\.?\s?sc|m\.?\s?sc|b\.?\s?com|m\.?\s?com|b\.?\s?a\.?(?=\s|$|,)|m\.?\s?a\.?(?=\s|$|,)|b\.?\s?f\.?\s?a\.?(?=\s|$|,)|m\.?\s?f\.?\s?a\.?(?=\s|$|,)|b\.?\s?arch|m\.?\s?arch|b\.?\s?des|m\.?\s?des|b\.?\s?ed\.?(?=\s|$|,)|llb|llm|b\.?\s?asc|m\.?\s?asc|b\.?\s?s\.?(?=\s|$|,)|m\.?\s?s\.?(?=\s|$|,)|bba|mba|bca|mca|ph\.?\s?d|bachelor(?:'s)?|master(?:'s)?|doctorate|diploma|associate(?:'s)?\s+degree|higher\s+secondary|senior\s+secondary|secondary\s+school\s+certificate|class\s+(?:x|xii|10|12)\b|(?:10|12)th\b|hsc\b|ssc\b|a-levels?|gcse|cbse|icse)/i;
const INSTITUTION_RE =
  /\b(?:university|college|institute|institution|school|academy|polytechnic|iit|nit|iiit|bits|vidyalaya|universit[àä]t)\b/i;
const SCORE_RE =
  /\b(c?gpa|cpi|sgpa|grade|percentage|score|marks|aggregate)\s*[:-]?\s*(\d+(?:\.\d+)?)\s*(?:(\/)\s*(\d+(?:\.\d+)?)|(%))?|(\d+(?:\.\d+)?)\s*\/\s*(10|4|5)(?:\.0+)?\b(?:\s*c?gpa)?|(\d{2}(?:\.\d+)?)\s*%/i;

export function parseScore(text: string): { score: Score; index: number; length: number } | null {
  const m = SCORE_RE.exec(text);
  if (!m) return null;
  let value: number;
  let outOf: number | null = null;
  if (m[2] !== undefined) {
    value = Number(m[2]);
    if (m[4] !== undefined) outOf = Number(m[4]);
    else if (m[5] !== undefined || /percent|aggregate/i.test(m[1] ?? "")) outOf = 100;
  } else if (m[6] !== undefined) {
    value = Number(m[6]);
    outOf = Number(m[7]);
  } else {
    value = Number(m[8]);
    outOf = 100;
  }
  if (!Number.isFinite(value)) return null;
  return {
    score: { raw: squash(m[0]), value, outOf },
    index: m.index,
    length: m[0].length,
  };
}

/** "Bachelor of Technology in Computer Science" -> ["Bachelor of Technology", "Computer Science"]. */
export function splitDegree(text: string): [string, string | null] {
  const parts = splitTopLevel(text, /\s+in\s+/i);
  if (parts.length < 2) return [text, null];
  return [parts[0] as string, parts.slice(1).join(" in ")];
}

function emptyEntry(): EducationEntry {
  return {
    institution: null,
    degree: null,
    field: null,
    start: null,
    end: null,
    score: null,
    notes: [],
  };
}

interface Piece {
  institution: string | null;
  degree: string | null;
  /** Bold-led text not recognised as either (an institution without a keyword). */
  unknownBold: string | null;
  unknownItalic: string | null;
  start: string | null;
  end: string | null;
  score: Score | null;
  notes: string[];
}

/** Read one non-bullet line into its slots. */
function readLine(line: Line, geo: SectionGeometry): Piece {
  const p: Piece = {
    institution: null,
    degree: null,
    unknownBold: null,
    unknownItalic: null,
    start: null,
    end: null,
    score: null,
    notes: [],
  };
  const texts: string[] = [];
  const right = rightSegment(line, geo);
  const sources: Array<[string, boolean]> = [
    [right?.text ?? "", true],
    [leftText(line, geo), false],
  ];
  for (const [source, isRight] of sources) {
    let t = source;
    if (t.trim() === "") continue;
    const sc = parseScore(t);
    if (sc) {
      p.score ??= sc.score;
      t = `${t.slice(0, sc.index)} ${t.slice(sc.index + sc.length)}`;
    }
    const range = parseDateRange(t);
    const single = range ? null : parseAnyDate(t);
    if (range) {
      p.start ??= range.start;
      p.end ??= range.end;
      t = withoutMatch(t, range);
    } else if (single && /[a-z]|^\d{1,2}\s*[/.]/i.test(single.raw)) {
      // "Completed July 2026", "Expected May 2027": an end date; the wording is kept as a note.
      p.end ??= single.end;
      if (isRight) {
        if (squash(t) !== single.raw) p.notes.push(squash(t));
        t = "";
      } else t = withoutMatch(t, single);
    } else {
      const years = yearsIn(t);
      if (years.length >= 2) {
        p.start ??= years[0] ?? null;
        p.end ??= years[years.length - 1] ?? null;
      } else if (years.length === 1) p.end ??= years[0] ?? null;
      t = t.replace(/(?<!\d)(?:19|20)\d{2}(?!\d)/g, " ");
    }
    t = trimSeparators(squash(t.replace(/\(\s*\)/g, "")));
    if (t === "" || /^(?:expected|completed|graduated)$/i.test(t)) continue;
    if (isRight) p.notes.push(t);
    else texts.push(t);
  }
  const parts = texts.flatMap((t) => {
    // "University of X – UM": a short upper-case acronym after a dash belongs to the name.
    const ps = headerParts(t).reduce<string[]>((acc, x) => {
      const last = acc[acc.length - 1];
      if (last !== undefined && /^[A-Z]{2,6}$/.test(x) && INSTITUTION_RE.test(last)) {
        acc[acc.length - 1] = `${last} – ${x}`;
      } else acc.push(x);
      return acc;
    }, []);
    // "B.Tech, Example University": split on a comma when the sides classify differently.
    return ps.flatMap((x) => {
      const pieces = splitTopLevel(x, /\s*,\s*/);
      if (
        pieces.length === 2 &&
        DEGREE_RE.test(pieces[0] as string) !== DEGREE_RE.test(pieces[1] as string) &&
        INSTITUTION_RE.test(pieces[0] as string) !== INSTITUTION_RE.test(pieces[1] as string)
      ) {
        return pieces;
      }
      return [x];
    });
  });
  const styles = partStyles(line, parts);
  parts.forEach((text, i) => {
    if (INSTITUTION_RE.test(text) && p.institution === null) {
      const [name, loc] = splitTrailingLocation(text);
      p.institution = name;
      if (loc !== null) p.notes.push(loc);
    } else if (DEGREE_RE.test(text) && p.degree === null) p.degree = text;
    else if (styles[i] === "bold" && p.unknownBold === null) p.unknownBold = text;
    else if (styles[i] === "italic" && p.unknownItalic === null) p.unknownItalic = text;
    else p.notes.push(text);
  });
  return p;
}

export function extractEducation(lines: Line[]): EducationEntry[] {
  const geo = geometryOf(lines);
  const out: EducationEntry[] = [];
  let cur: EducationEntry | null = null;
  let lastWasBullet = false;
  /** The current entry's degree came from a line that also named the institution. */
  let degreeCombined = false;
  for (const line of lines) {
    const s = stripBullet(line.text);
    if (s.text === "") continue;
    if (s.bullet) {
      if (cur) cur.notes.push(s.text);
      lastWasBullet = cur !== null;
      continue;
    }
    // A wrapped bullet ("Coursework: ..." over two lines) continues the last note, unless the
    // line is an entry header or carries right-aligned dates.
    if (
      lastWasBullet &&
      cur &&
      !isHeaderLine(line, geo) &&
      rightSegment(line, geo) === null &&
      cur.notes.length > 0
    ) {
      const i = cur.notes.length - 1;
      cur.notes[i] = `${cur.notes[i]} ${s.text}`;
      continue;
    }
    lastWasBullet = false;
    const p = readLine(line, geo);
    const header = isHeaderLine(line, geo);
    const conflict =
      cur !== null &&
      ((p.institution !== null && cur.institution !== null) ||
        (p.degree !== null && cur.degree !== null && !degreeCombined) ||
        (header && p.unknownBold !== null && cur.institution !== null && p.degree === null));
    if (cur === null || conflict) {
      cur = emptyEntry();
      out.push(cur);
      degreeCombined = false;
    }
    if (cur.degree === null && p.degree !== null && p.institution !== null) degreeCombined = true;
    cur.institution ??= p.institution ?? (header ? p.unknownBold : null);
    if (p.degree !== null && cur.degree === null) {
      const [degree, field] = splitDegree(p.degree);
      cur.degree = degree;
      cur.field = field;
    } else if (p.unknownItalic !== null && cur.degree === null) {
      const [degree, field] = splitDegree(p.unknownItalic);
      cur.degree = degree;
      cur.field = field;
    } else if (p.unknownItalic !== null) cur.notes.push(p.unknownItalic);
    if (cur.start === null && cur.end === null) {
      cur.start = p.start;
      cur.end = p.end;
    } else if (cur.end === null) cur.end = p.end;
    cur.score ??= p.score;
    cur.notes.push(...p.notes);
  }
  return out;
}
