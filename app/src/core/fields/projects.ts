/**
 * Project entries: {title, technologies, dates, bullets}.
 *
 * Header: a bold run of words (the title), then " | " (or another separator) and the tech
 * list, and/or a right-aligned segment holding the tech list or a date. The per-word bold flag
 * separates the title from the technologies, so "Parcel Router | Go, Redis" stays one entry
 * header even though most of its characters are not bold.
 */

import type { Line, ProjectEntry, Word } from "../models";
import { isDateOnly, parseAnyDate, parseDateRange, withoutMatch } from "./dates";
import {
  boldRunLength,
  geometryOf,
  groupEntries,
  isCompanionLine,
  isHeaderLine,
  leftText,
  rightSegment,
  type SectionGeometry,
} from "./entries";
import { splitSkillItems } from "./skills";
import { splitTopLevel, squash, trimSeparators } from "./text";

const TECH_LABEL_RE =
  /^(?:tech(?:nologies|nology)?(?:\s+stack)?|stack|built\s+with|tools(?:\s+used)?|environment)\s*:\s*/i;

function depth(text: string): number {
  let d = 0;
  for (const ch of text) {
    if (ch === "(" || ch === "[") d++;
    else if (ch === ")" || ch === "]") d--;
  }
  return d;
}

const TITLE_SEP_RE = /\s*\|\s*/;

/** Title (leading bold run, brackets kept balanced) and the rest of the left text. */
function splitTitle(line: Line, geo: SectionGeometry): [string, string] {
  const left = leftText(line, geo);
  const run = isHeaderLine(line, geo) ? boldRunLength(line) : 0;
  const words = line.words.filter((w) => !w.iconFont);
  const right = rightSegment(line, geo);
  const leftWords = right ? words.filter((w: Word) => w.x1 <= right.x0) : words;
  let n = Math.min(run, leftWords.length);
  if (n === 0) {
    // Only "|" separates a title from its technologies without a change of style.
    const [first, ...rest] = splitTopLevel(left, TITLE_SEP_RE).map(trimSeparators);
    return [first ?? "", rest.join(" | ")];
  }
  while (
    n < leftWords.length &&
    depth(
      leftWords
        .slice(0, n)
        .map((w) => w.text)
        .join(" "),
    ) > 0
  ) {
    n++;
  }
  let title = leftWords
    .slice(0, n)
    .map((w) => w.text)
    .join(" ");
  let rest = leftWords
    .slice(n)
    .map((w) => w.text)
    .join(" ");
  // A wholly bold "Title | Tech" line: split at the first separator.
  const parts = splitTopLevel(title, TITLE_SEP_RE);
  if (parts.length > 1) {
    title = parts[0] as string;
    rest = `${parts.slice(1).join(", ")} ${rest}`;
  }
  return [trimSeparators(title), trimSeparators(rest)];
}

function techText(text: string): string {
  let t = text.replace(TECH_LABEL_RE, "").trim();
  if (/^\(.*\)$/.test(t) && depth(t.slice(1, -1)) === 0) t = t.slice(1, -1);
  return t;
}

export function buildProjectEntry(lines: Line[], geo: SectionGeometry): ProjectEntry {
  const e: ProjectEntry = {
    title: null,
    technologies: [],
    start: null,
    end: null,
    dateRaw: null,
    bullets: [],
  };
  const tech: string[] = [];
  const setDate = (raw: string): boolean => {
    const d = parseAnyDate(raw);
    if (!d || !isDateOnly(raw)) return false;
    if (e.dateRaw === null) {
      e.start = d.start;
      e.end = d.end;
      e.dateRaw = d.raw;
    }
    return true;
  };
  lines.forEach((line, i) => {
    const first = line.segments[0];
    if (i === 0 && lines.length === 1 && line.segments.length >= 3 && !isHeaderLine(line, geo)) {
      // A row of a table of one-line projects: title | technologies | description.
      e.title = squash(first?.text ?? "") || null;
      tech.push(techText(line.segments[1]?.text ?? ""));
      e.bullets = line.segments.slice(2).map((s) => s.text);
      return;
    }
    const right = rightSegment(line, geo);
    if (right && !setDate(right.text)) tech.push(techText(right.text));
    if (i === 0) {
      const [title, rest] = splitTitle(line, geo);
      e.title = title === "" ? null : squash(title);
      let r = rest;
      const d = parseDateRange(r);
      if (d) {
        setDate(d.raw);
        r = trimSeparators(withoutMatch(r, d));
      }
      if (r !== "" && !setDate(r)) tech.push(techText(r));
    } else {
      const text = leftText(line, geo);
      if (text !== "" && !setDate(text)) tech.push(techText(text));
    }
  });
  e.technologies = splitSkillItems(tech.join(", "));
  return e;
}

export function extractProjects(lines: Line[]): ProjectEntry[] {
  const geo = geometryOf(lines);
  const isCompanion = (line: Line, g: SectionGeometry) =>
    isCompanionLine(line, g) || TECH_LABEL_RE.test(line.text.trim());
  return groupEntries(lines, geo, { isCompanion }).map((block) => {
    const e = buildProjectEntry(block.header, geo);
    e.bullets = [...e.bullets, ...block.items];
    return e;
  });
}
