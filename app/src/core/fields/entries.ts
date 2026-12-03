/**
 * Shared logic for entry-based sections (experience, projects, education): which lines are
 * entry headers, which segment is right-aligned, and how a header block splits into parts.
 *
 * A new entry starts only at a header line: a non-bullet line led by a run of bold words that
 * is followed by a separator, fills the first segment, or sits beside a right-aligned segment.
 * A date on its own never starts an entry.
 */

import type { Line, Segment, Word } from "../models";
import { isDateOnly, parseAnyDate, parseDateRange } from "./dates";
import { splitTopLevel, stripBullet, trimSeparators } from "./text";

/** A segment ending within this many points of the section's right edge is right-aligned. */
export const RIGHT_ALIGN_TOLERANCE = 12;

export interface SectionGeometry {
  /** Right edge of the text in the section (max line x1). */
  rightEdge: number;
}

/**
 * The right edge is taken from the last segments of non-bullet lines that have two or more
 * segments (where right-aligned dates and locations live), so one overflowing bullet line
 * cannot push it away. Without such lines it falls back to the widest line.
 */
export function geometryOf(lines: Line[]): SectionGeometry {
  const ends = lines
    .filter((l) => l.segments.length >= 2 && !stripBullet(l.text).bullet)
    .map((l) => (l.segments[l.segments.length - 1] as Segment).x1);
  if (ends.length > 0) return { rightEdge: Math.max(...ends) };
  return { rightEdge: lines.length ? Math.max(...lines.map((l) => l.x1)) : 0 };
}

function textWords(line: Line): Word[] {
  return line.words.filter((w) => !w.iconFont);
}

/** The right-aligned segment of a line (not its first segment), or null. */
export function rightSegment(line: Line, geo: SectionGeometry): Segment | null {
  if (line.segments.length < 2) return null;
  const last = line.segments[line.segments.length - 1] as Segment;
  return last.x1 >= geo.rightEdge - RIGHT_ALIGN_TOLERANCE ? last : null;
}

/** Text left of the right-aligned segment (the whole line when there is none). */
export function leftText(line: Line, geo: SectionGeometry): string {
  const right = rightSegment(line, geo);
  const segs = right ? line.segments.filter((s) => s !== right) : line.segments;
  return segs
    .map((s) => s.text)
    .join(" ")
    .trim();
}

const SEPARATOR_WORD_RE = /^(?:\||[–—-]|@|at|,)$/i;

/** Number of leading text words that are bold. */
export function boldRunLength(line: Line): number {
  let n = 0;
  for (const w of textWords(line)) {
    if (!w.bold) break;
    n++;
  }
  return n;
}

/**
 * Is the line led by bold text in a way that marks an entry header? A bold run that ends with
 * ":" is a label ("Tech stack:"), not a header. A wrapped bullet that merely starts with one
 * bold word does not qualify either, because its first segment is mostly regular text.
 */
export function isBoldLed(line: Line, geo: SectionGeometry): boolean {
  const words = textWords(line);
  const run = boldRunLength(line);
  if (run === 0) return false;
  const lastBold = words[run - 1] as Word;
  if (/:$/.test(lastBold.text)) return false;
  const first = line.segments[0];
  if (first?.bold) return true;
  if (/[|,–—]$/.test(lastBold.text)) return true;
  const next = words[run];
  if (next && SEPARATOR_WORD_RE.test(next.text)) return true;
  // The bold run fills the first segment and a right-aligned segment follows.
  if (first && rightSegment(line, geo) && lastBold.x1 >= first.x1 - 0.5) return true;
  return false;
}

export function isHeaderLine(line: Line, geo: SectionGeometry): boolean {
  if (stripBullet(line.text).bullet) return false;
  return isBoldLed(line, geo);
}

/** A line under a header that still belongs to the header block. */
export function isCompanionLine(line: Line, geo: SectionGeometry): boolean {
  if (stripBullet(line.text).bullet) return false;
  if (line.segments[0]?.italic || line.italic) return true;
  if (rightSegment(line, geo)) return true;
  return isDateOnly(line.text);
}

/** A non-bold line with a right-aligned date, e.g. a second role under the same organisation. */
export function isSubHeader(line: Line, geo: SectionGeometry): boolean {
  if (stripBullet(line.text).bullet) return false;
  const right = rightSegment(line, geo);
  return right !== null && parseAnyDate(right.text) !== null && leftText(line, geo) !== "";
}

/** Separators between header parts: " | ", " – ", " — ", " - ", " @ ", " at ". */
// "at" does not split inside an institution name ("University of Texas at Austin").
export const PART_SEP_RE =
  /\s+(?:\||[–—-]|@)\s+|\s*\|\s*|(?<!\b(?:university|college|institute|school|academy|polytechnic)\b[^|–—@-]*)\s+at\s+/i;

export function headerParts(text: string): string[] {
  return splitTopLevel(text, PART_SEP_RE)
    .map(trimSeparators)
    .filter((p) => p !== "");
}

// ---- role / organisation -------------------------------------------------------------------

const ROLE_RE =
  /\b(?:engineer(?:ing)?|developer|intern(?:ship)?|analyst|scientist|manager|lead|researcher|consultant|designer|architect|associate|director|head|specialist|assistant|administrator|officer|coordinator|programmer|founder|co-founder|trainee|fellow|technician|executive|sde|swe|volunteer|tutor|president|secretary|accountant|auditor|controller|teacher|instructor|lecturer|professor|clerk|representative|supervisor|paralegal|attorney|therapist|pharmacist|nurse|writer|editor|strategist|planner|advisor|adviser|recruiter|trainer)\b/i;
/** Legal forms and institution words: strong evidence of an organisation. */
const ORG_STRONG_RE =
  /\b(?:pvt|private|ltd|limited|inc|llc|llp|corp|corporation|company|gmbh|plc|university|college|institute|school|organi[sz]ation|foundation|bank|hospital|ministry|council)\b\.?/i;
/** Sector words: weak evidence ("Software Engineer" is a role). */
const ORG_WEAK_RE =
  /\b(?:technologies|technology|tech|solutions|labs?|laboratory|systems|software|group|consulting|services|studios?|ventures|analytics|centre|center|society|club|agency)\b/i;

export function isRoleish(text: string): boolean {
  return ROLE_RE.test(text) && !ORG_STRONG_RE.test(text);
}

export function isOrgish(text: string): boolean {
  return ORG_STRONG_RE.test(text) || (ORG_WEAK_RE.test(text) && !ROLE_RE.test(text));
}

export type Vote = "role" | "org" | null;

/** Keyword vote for one string. */
export function keywordVote(text: string): Vote {
  const role = isRoleish(text);
  const org = isOrgish(text);
  if (role && !org) return "role";
  if (org && !role) return "org";
  return null;
}

/** Keyword vote for the first of two strings (the second gets the other slot). */
export function keywordVotePair(a: string, b: string): Vote {
  const score =
    (isRoleish(a) ? 1 : 0) + (isOrgish(b) ? 1 : 0) - (isRoleish(b) ? 1 : 0) - (isOrgish(a) ? 1 : 0);
  if (score > 0) return "role";
  if (score < 0) return "org";
  return null;
}

/**
 * Two signals decide first: style and pairing. If they agree (or only one is present) that
 * decides; if they disagree or neither is present, keywords break the tie; otherwise null.
 */
export function decide(style: Vote, pairing: Vote, keywords: Vote): Vote {
  if (style && pairing) return style === pairing ? style : keywords;
  return style ?? pairing ?? keywords;
}

// ---- grouping lines into entries -----------------------------------------------------------

export interface Block {
  /** Header lines (a header line plus companions, or the lines up to a standalone date line). */
  header: Line[];
  /** Bullets (marker stripped, continuations joined) and other body lines. */
  items: string[];
  /**
   * Plain lines between the header and the first marked bullet ("Supervisor: ...", a one-line
   * summary): description text, not bullets. Empty when the entry has no marked bullets.
   */
  lead: string[];
  /** Started by a sub-header (second role under the previous organisation). */
  subHeader: boolean;
}

export interface GroupOptions {
  isCompanion?: (line: Line, geo: SectionGeometry) => boolean;
  /** Let a non-bold line with a right-aligned date start an entry after bullets. */
  subHeaders?: boolean;
  /** Drop "Label: value" lines (supervisor, hours per week) that precede the bullets. */
  dropLabelLines?: boolean;
}

/** A gap above a line this many times the median line pitch separates entries. */
export const ENTRY_GAP_RATIO = 1.6;
/** A header line is this many points larger than the section's body text. */
const ENTRY_SIZE_MARGIN = 1.5;
const MAX_HEADER_WORDS = 10;
const LABEL_LINE_RE = /^[\p{L}][\p{L} &/'-]{0,30}:\s*\S/u;

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

/** Does the line carry a date: only a date, a date range, or a right-aligned date? */
export function hasDateCue(line: Line, geo: SectionGeometry): boolean {
  if (stripBullet(line.text).bullet) return false;
  if (isDateOnly(line.text)) return true;
  const right = rightSegment(line, geo);
  if (right !== null && isDateOnly(right.text)) return true;
  const range = parseDateRange(leftText(line, geo));
  return range !== null && line.text.split(/\s+/).length <= MAX_HEADER_WORDS;
}

/** Same column positions on both lines: consecutive rows of a table of one-line entries. */
function sameColumns(a: Line, b: Line): boolean {
  return (
    a.segments.length >= 3 &&
    a.segments.length === b.segments.length &&
    a.segments.every((s, i) => Math.abs(s.x0 - (b.segments[i] as Segment).x0) <= 2)
  );
}

/**
 * Split a section's lines into entries. Bullet lines become items; a non-bullet, non-header
 * line right after a bullet is that bullet's wrapped continuation (joined with a space). At
 * most one companion line joins a header; any other plain line is an item of its own.
 *
 * Entries without bold headers start at: a line with a right-aligned date or a date range after
 * the entry's body; a short line set apart by a gap well above the line pitch that is followed
 * by a date line, a bullet or that is larger than the body text; and a row of a table of
 * one-line entries. The header then runs up to a standalone date line when one follows closely.
 */
export function groupEntries(
  lines: Line[],
  geo: SectionGeometry,
  opts: GroupOptions = {},
): Block[] {
  const isCompanion = opts.isCompanion ?? isCompanionLine;
  const pitch = median(lines.slice(1).map((l, i) => l.top - (lines[i] as Line).top));
  const bodySize = median(lines.map((l) => l.size));
  const blocks: Block[] = [];
  let cur: Block | null = null;
  let lastWasBullet = false;
  let companionOpen = false;
  let sawMarker = false;

  const newBlock = (header: Line[], subHeader = false): void => {
    cur = { header, items: [], lead: [], subHeader };
    blocks.push(cur);
    lastWasBullet = false;
    companionOpen = header.length === 1;
    sawMarker = false;
  };
  /** Lines i..j where j is a standalone date line at most two lines below; else just i. */
  const headerSpan = (i: number): Line[] => {
    for (const j of [i + 1, i + 2]) {
      const l = lines[j];
      if (!l || stripBullet(l.text).bullet) break;
      if (isDateOnly(l.text) && rightSegment(l, geo) === null) return lines.slice(i, j + 1);
    }
    return [lines[i] as Line];
  };
  const startsUnmarked = (i: number): boolean => {
    const line = lines[i] as Line;
    const prev = lines[i - 1];
    if (!prev || pitch <= 0 || line.top - prev.top < ENTRY_GAP_RATIO * pitch) return false;
    const text = stripBullet(line.text).text;
    if (text.split(/\s+/).length > MAX_HEADER_WORDS || /[.!?]$/.test(text)) return false;
    const next = lines[i + 1];
    const after = lines[i + 2];
    return (
      (next !== undefined && (hasDateCue(next, geo) || stripBullet(next.text).bullet)) ||
      (after !== undefined && hasDateCue(after, geo)) ||
      line.size >= bodySize + ENTRY_SIZE_MARGIN
    );
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as Line;
    const s = stripBullet(line.text);
    if (s.text === "") continue;
    if (s.bullet) {
      if (!cur) newBlock([]);
      const open = cur as Block | null;
      if (open && !sawMarker && open.items.length > 0) {
        // Plain lines before the first marked bullet are description, not bullets.
        open.lead.push(...open.items);
        open.items = [];
      }
      sawMarker = true;
      open?.items.push(s.text);
      lastWasBullet = true;
      companionOpen = false;
      continue;
    }
    if (isHeaderLine(line, geo)) {
      newBlock([line]);
      companionOpen = true;
      continue;
    }
    const open = cur as Block | null;
    if (lastWasBullet && open) {
      if (opts.subHeaders && isSubHeader(line, geo)) {
        newBlock([line], true);
        companionOpen = true;
        continue;
      }
      if (startsUnmarked(i)) {
        newBlock(headerSpan(i));
        i += (cur as unknown as Block).header.length - 1;
        continue;
      }
      const k = open.items.length - 1;
      open.items[k] = `${open.items[k]} ${s.text}`;
      continue;
    }
    if (!open) {
      // No styled header before this line (unstyled resume): it heads the first entry.
      newBlock(headerSpan(i));
      i += (cur as unknown as Block).header.length - 1;
      continue;
    }
    const prev = lines[i - 1];
    if (
      (open.items.length + open.lead.length > 0 &&
        ((rightSegment(line, geo) !== null && hasDateCue(line, geo)) || startsUnmarked(i))) ||
      (prev !== undefined && sameColumns(prev, line))
    ) {
      newBlock(headerSpan(i));
      i += (cur as unknown as Block).header.length - 1;
      continue;
    }
    if (companionOpen && open.header.length === 1 && isCompanion(line, geo)) {
      open.header.push(line);
      companionOpen = false;
      continue;
    }
    companionOpen = false;
    lastWasBullet = false;
    if (
      opts.dropLabelLines &&
      !sawMarker &&
      open.items.length === 0 &&
      LABEL_LINE_RE.test(s.text)
    ) {
      continue;
    }
    open.items.push(s.text);
  }
  return blocks;
}

// ---- part styles -----------------------------------------------------------------------------

export type Style = "bold" | "italic" | "plain";

/**
 * Style of each part of a line's text, from the per-word flags: the words of each part are
 * found in order and the part is bold / italic when most of its characters are.
 */
export function partStyles(line: Line, parts: string[]): Style[] {
  const words = textWords(line);
  let cursor = 0;
  return parts.map((part) => {
    const tokens = part.split(/\s+/).filter(Boolean);
    const first = tokens[0];
    let start = cursor;
    while (start < words.length && !(words[start] as Word).text.includes(first ?? "")) start++;
    if (start >= words.length) return "plain";
    const ws = words.slice(start, start + tokens.length);
    cursor = start + tokens.length;
    let total = 0;
    let bold = 0;
    let italic = 0;
    for (const w of ws) {
      const n = Array.from(w.text).length;
      total += n;
      if (w.bold) bold += n;
      if (w.italic) italic += n;
    }
    if (total > 0 && bold / total >= 0.6) return "bold";
    if (total > 0 && italic / total >= 0.6) return "italic";
    return "plain";
  });
}
