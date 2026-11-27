/**
 * Shared logic for entry-based sections (experience, projects, education): which lines are
 * entry headers, which segment is right-aligned, and how a header block splits into parts.
 *
 * A new entry starts only at a header line: a non-bullet line led by a run of bold words that
 * is followed by a separator, fills the first segment, or sits beside a right-aligned segment.
 * A date on its own never starts an entry.
 */

import type { Line, Segment, Word } from "../models";
import { isDateOnly, parseAnyDate } from "./dates";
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
export const PART_SEP_RE = /\s+(?:\||[–—-]|@|at)\s+|\s*\|\s*/i;

export function headerParts(text: string): string[] {
  return splitTopLevel(text, PART_SEP_RE)
    .map(trimSeparators)
    .filter((p) => p !== "");
}

// ---- role / organisation -------------------------------------------------------------------

const ROLE_RE =
  /\b(?:engineer(?:ing)?|developer|intern(?:ship)?|analyst|scientist|manager|lead|researcher|consultant|designer|architect|associate|director|head|specialist|assistant|administrator|officer|coordinator|programmer|founder|co-founder|trainee|fellow|technician|executive|sde|swe|volunteer|tutor|president|secretary)\b/i;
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
  /** Header line plus at most one companion line. */
  header: Line[];
  /** Bullets (marker stripped, continuations joined) and other body lines. */
  items: string[];
  /** Started by a sub-header (second role under the previous organisation). */
  subHeader: boolean;
}

export interface GroupOptions {
  isCompanion?: (line: Line, geo: SectionGeometry) => boolean;
  /** Let a non-bold line with a right-aligned date start an entry after bullets. */
  subHeaders?: boolean;
}

/**
 * Split a section's lines into entries. Bullet lines become items; a non-bullet, non-header
 * line right after a bullet is that bullet's wrapped continuation (joined with a space). At
 * most one companion line joins a header; any other plain line is an item of its own.
 */
export function groupEntries(
  lines: Line[],
  geo: SectionGeometry,
  opts: GroupOptions = {},
): Block[] {
  const isCompanion = opts.isCompanion ?? isCompanionLine;
  const blocks: Block[] = [];
  let cur: Block | null = null;
  let lastWasBullet = false;
  let companionOpen = false;
  for (const line of lines) {
    const s = stripBullet(line.text);
    if (s.text === "") continue;
    if (s.bullet) {
      if (!cur) {
        cur = { header: [], items: [], subHeader: false };
        blocks.push(cur);
      }
      cur.items.push(s.text);
      lastWasBullet = true;
      companionOpen = false;
      continue;
    }
    if (isHeaderLine(line, geo)) {
      cur = { header: [line], items: [], subHeader: false };
      blocks.push(cur);
      lastWasBullet = false;
      companionOpen = true;
      continue;
    }
    if (lastWasBullet && cur) {
      if (opts.subHeaders && isSubHeader(line, geo)) {
        cur = { header: [line], items: [], subHeader: true };
        blocks.push(cur);
        lastWasBullet = false;
        companionOpen = true;
        continue;
      }
      const i = cur.items.length - 1;
      cur.items[i] = `${cur.items[i]} ${s.text}`;
      continue;
    }
    if (!cur) {
      // No styled header before this line (unstyled resume): it heads the first entry.
      cur = { header: [line], items: [], subHeader: false };
      blocks.push(cur);
      companionOpen = true;
      continue;
    }
    if (companionOpen && cur.header.length === 1 && isCompanion(line, geo)) {
      cur.header.push(line);
      companionOpen = false;
      continue;
    }
    cur.items.push(s.text);
    companionOpen = false;
    lastWasBullet = false;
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
