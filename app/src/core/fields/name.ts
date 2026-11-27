/** The candidate's name: the largest text near the top of page 1. */

import type { Line } from "../models";
import { classifyHeading } from "../sections";
import { splitTopLevel } from "./text";

/** The name must start within this fraction of page 1's height. */
export const NAME_ZONE_FRACTION = 0.25;

const NAME_SEP_RE = /\s+[|•·]\s+|\s+[–—]\s+/;

export function looksLikeName(text: string): boolean {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 5 || text.length > 60) return false;
  if (/[\d@/\\:]/.test(text)) return false;
  if (!/\p{L}/u.test(text)) return false;
  return classifyHeading(text) === null;
}

/**
 * Largest-font line in the top zone of page 1 (top-most on ties). Its first segment or first
 * "|"-separated part is used when the line also carries other details.
 */
export function extractName(lines: Line[], pageHeight: number): string | null {
  const zone = lines.filter(
    (l) =>
      l.page === 1 &&
      !l.isPageArtifact &&
      l.text.trim() !== "" &&
      l.top <= pageHeight * NAME_ZONE_FRACTION,
  );
  if (zone.length === 0) return null;
  const maxSize = Math.max(...zone.map((l) => l.size));
  const best = zone.filter((l) => l.size === maxSize).sort((a, b) => a.top - b.top)[0];
  if (!best) return null;
  const candidates = [
    best.text.trim(),
    best.segments[0]?.text.trim() ?? "",
    splitTopLevel(best.text, NAME_SEP_RE)[0] ?? "",
  ];
  return candidates.find((c) => c !== "" && looksLikeName(c)) ?? null;
}
