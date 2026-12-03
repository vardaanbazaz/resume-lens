/**
 * Experience entries: {title, organization, location, dates, bullets}.
 *
 * Supported header layouts:
 * - main: line 1 = bold organisation + right-aligned location, line 2 = italic role +
 *   right-aligned dates;
 * - swapped: role + dates on line 1, organisation + location on line 2;
 * - dates on the organisation line;
 * - a single line "Role | Org   dates" (or "Org, Role", "Role at Org").
 *
 * Role vs organisation: a style vote (bold = organisation, italic = role) and a pairing vote
 * (the part sharing a line with the dates = role, with the location = organisation). Agreement
 * (or a single vote) decides; otherwise keyword hints break the tie; otherwise the entry is
 * marked ambiguous and both strings stay in `header`.
 */

import type { ExperienceEntry, Line } from "../models";
import { type DateMatch, isDateOnly, parseAnyDate, parseDateRange, withoutMatch } from "./dates";
import {
  decide,
  type GroupOptions,
  geometryOf,
  groupEntries,
  headerParts,
  isOrgish,
  isRoleish,
  keywordVote,
  keywordVotePair,
  leftText,
  partStyles,
  rightSegment,
  type SectionGeometry,
  type Style,
  type Vote,
} from "./entries";
import { splitTopLevel, splitTrailingLocation, trimSeparators } from "./text";

interface Candidate {
  text: string;
  line: number;
  style: Style;
}

interface HeaderInfo {
  candidates: Candidate[];
  date: DateMatch | null;
  /** Location per header line index. */
  locations: Map<number, string>;
  dateLines: Set<number>;
}

function readHeader(lines: Line[], geo: SectionGeometry): HeaderInfo {
  const info: HeaderInfo = {
    candidates: [],
    date: null,
    locations: new Map(),
    dateLines: new Set(),
  };
  lines.forEach((line, i) => {
    const right = rightSegment(line, geo);
    if (right) {
      const d = parseAnyDate(right.text);
      if (d && isDateOnly(right.text)) {
        info.date ??= d;
        info.dateLines.add(i);
      } else {
        info.locations.set(i, right.text.trim());
      }
    }
    let left = leftText(line, geo);
    const inLeft = parseDateRange(left);
    if (inLeft) {
      info.date ??= inLeft;
      info.dateLines.add(i);
      left = withoutMatch(left, inLeft);
    }
    let parts = headerParts(left).filter((p) => {
      if (!isDateOnly(p)) return true;
      info.date ??= parseAnyDate(p);
      info.dateLines.add(i);
      return false;
    });
    // "Data Analyst Intern, Sample Analytics Ltd": split on the comma only when one side is a
    // role and the other an organisation (a comma is also common inside names and places).
    if (parts.length === 1) {
      const pieces = splitTopLevel(parts[0] as string, /\s*,\s*/).map(trimSeparators);
      const [x, y] = pieces as [string, string];
      if (
        pieces.length === 2 &&
        ((isRoleish(x) && !isOrgish(x) && isOrgish(y) && !isRoleish(y)) ||
          (isRoleish(y) && !isRoleish(x) && isOrgish(x) && !isOrgish(y)))
      ) {
        parts = pieces;
      }
    }
    const styles = partStyles(line, parts);
    parts.forEach((part, j) => {
      const [text, loc] = splitTrailingLocation(part);
      if (loc !== null && !info.locations.has(i)) info.locations.set(i, loc);
      info.candidates.push({ text, line: i, style: styles[j] ?? "plain" });
    });
  });
  return info;
}

/**
 * The two strings to decide between: the first part of each header line when both lines have
 * parts (so a " | Team" suffix on line 1 never hides the role on line 2), else the first two
 * parts of the single line.
 */
function pickPair(cands: Candidate[]): [Candidate | undefined, Candidate | undefined] {
  const line0 = cands.filter((c) => c.line === 0);
  const line1 = cands.filter((c) => c.line === 1);
  if (line0.length > 0 && line1.length > 0) return [line0[0], line1[0]];
  return [cands[0], cands[1]];
}

function styleVoteSingle(c: Candidate): Vote {
  if (c.style === "bold") return "org";
  if (c.style === "italic") return "role";
  return null;
}

function pairingVoteSingle(c: Candidate, info: HeaderInfo): Vote {
  const date = info.dateLines.has(c.line);
  const loc = info.locations.has(c.line);
  if (date && !loc) return "role";
  if (loc && !date) return "org";
  return null;
}

/** Vote for candidate `a` against `b`. */
function styleVotePair(a: Candidate, b: Candidate): Vote {
  if (a.style === b.style) return null;
  if (a.style === "bold" && b.style !== "bold") return "org";
  if (b.style === "bold" && a.style !== "bold") return "role";
  if (a.style === "italic") return "role";
  if (b.style === "italic") return "org";
  return null;
}

function pairingVotePair(a: Candidate, b: Candidate, info: HeaderInfo): Vote {
  if (a.line === b.line) return null;
  const aDate = info.dateLines.has(a.line);
  const bDate = info.dateLines.has(b.line);
  if (aDate !== bDate) return aDate ? "role" : "org";
  const aLoc = info.locations.has(a.line);
  const bLoc = info.locations.has(b.line);
  if (aLoc !== bLoc) return aLoc ? "org" : "role";
  return null;
}

function emptyEntry(): ExperienceEntry {
  return {
    title: null,
    organization: null,
    location: null,
    start: null,
    end: null,
    dateRaw: null,
    bullets: [],
    ambiguous: false,
    header: [],
  };
}

export function buildExperienceEntry(lines: Line[], geo: SectionGeometry): ExperienceEntry {
  const e = emptyEntry();
  const info = readHeader(lines, geo);
  e.header = info.candidates.map((c) => c.text);
  if (info.date) {
    e.start = info.date.start;
    e.end = info.date.end;
    e.dateRaw = info.date.raw;
  }
  const [a, b] = pickPair(info.candidates);
  let orgLine: number | null = null;
  if (a && b) {
    const vote = decide(
      styleVotePair(a, b),
      pairingVotePair(a, b, info),
      keywordVotePair(a.text, b.text),
    );
    if (vote === "role") {
      e.title = a.text;
      e.organization = b.text;
      orgLine = b.line;
    } else if (vote === "org") {
      e.organization = a.text;
      e.title = b.text;
      orgLine = a.line;
    } else {
      e.ambiguous = true;
    }
  } else if (a) {
    const vote = decide(styleVoteSingle(a), pairingVoteSingle(a, info), keywordVote(a.text));
    if (vote === "role") e.title = a.text;
    else if (vote === "org") {
      e.organization = a.text;
      orgLine = a.line;
    } else e.ambiguous = true;
  }
  if (info.locations.size > 0) {
    e.location =
      (orgLine !== null ? info.locations.get(orgLine) : undefined) ??
      [...info.locations.values()][0] ??
      null;
  }
  return e;
}

export function extractExperience(lines: Line[]): ExperienceEntry[] {
  const geo = geometryOf(lines);
  const opts: GroupOptions = { subHeaders: true, dropLabelLines: true };
  const out: ExperienceEntry[] = [];
  for (const block of groupEntries(lines, geo, opts)) {
    const e = buildExperienceEntry(block.header, geo);
    e.bullets = block.items;
    const prev = out[out.length - 1];
    // A second role under the same organisation inherits it.
    if (block.subHeader && prev && e.organization === null && e.title !== null) {
      e.organization = prev.organization;
      e.location ??= prev.location;
    }
    out.push(e);
  }
  return out;
}
