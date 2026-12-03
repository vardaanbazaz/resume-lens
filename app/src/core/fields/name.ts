/** The candidate's name: the largest text near the top of page 1. */

import type { Line } from "../models";
import { classifyHeading, isRuleLine } from "../sections";
import { findEmail, findPhone, findTextUrls } from "./contact";
import { splitTopLevel, squash } from "./text";

/** The name must start within this fraction of page 1's height. */
export const NAME_ZONE_FRACTION = 0.25;

const NAME_SEP_RE = /\s+[|•·]\s+|\s+[–—]\s+/;

/** Post-nominal credentials and suffixes that follow a name ("Jane Doe, CPA"). */
const CREDENTIALS = new Set([
  "phd",
  "md",
  "mba",
  "cpa",
  "cma",
  "cfa",
  "cfp",
  "pmp",
  "cissp",
  "pe",
  "esq",
  "jd",
  "llm",
  "rn",
  "dds",
  "msc",
  "bsc",
  "ms",
  "ma",
  "bs",
  "ba",
  "mtech",
  "btech",
  "mca",
  "bca",
  "frm",
  "csm",
  "jr",
  "sr",
]);

function isCredential(token: string): boolean {
  return CREDENTIALS.has(token.toLowerCase().replace(/[.\s]/g, ""));
}

/** "Jane Doe, CPA, PMP" -> "Jane Doe"; "John Roe PhD" -> "John Roe". */
export function stripCredentials(text: string): string {
  const parts = text.split(/\s*,\s*/);
  const first = parts[0] ?? text;
  const rest = parts.slice(1);
  let kept = first;
  if (rest.length > 0 && rest.every((p) => p.split(/\s+/).every(isCredential))) kept = first;
  else if (rest.length > 0) kept = text;
  const tokens = kept.split(/\s+/);
  while (tokens.length > 2 && isCredential(tokens[tokens.length - 1] as string)) tokens.pop();
  return tokens.join(" ");
}

export function looksLikeName(text: string): boolean {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 5 || text.length > 60) return false;
  if (/[\d@/\\:]/.test(text)) return false;
  if (/\bwww\.|\.(?:com|org|net|io|dev|in)\b/i.test(text)) return false;
  if (!/\p{L}/u.test(text)) return false;
  return classifyHeading(text) === null;
}

/** Drop leading emoji and symbol glyphs, then trailing credentials. */
function cleanName(text: string): string {
  return stripCredentials(squash(text.replace(/^[^\p{L}]+/u, "")));
}

function isContactText(text: string): boolean {
  return findEmail(text) !== null || findPhone(text) !== null || findTextUrls(text).length > 0;
}

/**
 * On a line with several segments, a segment that sits directly above, and at the same left
 * edge as, an email, phone or URL is the first line of a contact block, whatever its words are.
 * (A name on a line of its own often has the email right below it, so it is exempt.)
 */
function headsContactBlock(line: Line, x0: number, zone: Line[]): boolean {
  if (line.segments.length < 2) return false;
  return zone.some(
    (l) =>
      l !== line &&
      l.top > line.top &&
      l.top - line.top <= 2.2 * line.size &&
      l.segments.some((s) => Math.abs(s.x0 - x0) <= 6 && isContactText(s.text)),
  );
}

/** Candidate name strings of one line, best first, each with the x of its left edge. */
function candidatesOf(line: Line): Array<[string, number]> {
  const out: Array<[string, number]> = [[line.text.trim(), line.x0]];
  for (const s of line.segments) out.push([s.text.trim(), s.x0]);
  const part = splitTopLevel(line.text, NAME_SEP_RE)[0];
  if (part) out.push([part, line.x0]);
  return out;
}

function nameOf(line: Line, zone: Line[]): string | null {
  for (const [raw, x0] of candidatesOf(line)) {
    const c = cleanName(raw);
    if (c === "" || isContactText(c) || !looksLikeName(c)) continue;
    if (headsContactBlock(line, x0, zone)) continue;
    return c;
  }
  return null;
}

/**
 * Largest-font line in the top zone of page 1 (top-most on ties). Its first segment or first
 * "|"-separated part is used when the line also carries other details. When the largest line is
 * not a name (a rule, a heading, a contact block), the first plausible line of the zone is.
 */
export function extractName(lines: Line[], pageHeight: number): string | null {
  const zone = lines.filter(
    (l) =>
      l.page === 1 &&
      !l.isPageArtifact &&
      l.text.trim() !== "" &&
      !isRuleLine(l.text.trim()) &&
      l.top <= pageHeight * NAME_ZONE_FRACTION,
  );
  if (zone.length === 0) return null;
  const maxSize = Math.max(...zone.map((l) => l.size));
  const best = zone.filter((l) => l.size === maxSize).sort((a, b) => a.top - b.top)[0];
  const fromBest = best ? nameOf(best, zone) : null;
  if (fromBest !== null) return fromBest;
  for (const l of [...zone].sort((a, b) => a.top - b.top)) {
    const n = nameOf(l, zone);
    if (n !== null) return n;
  }
  return null;
}
