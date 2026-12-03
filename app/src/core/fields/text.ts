/**
 * Text helpers shared by the field extractors: bullet markers, splitting outside parentheses
 * and grouping lines into bullet items with wrapped continuations.
 */

import type { Line } from "../models";

/**
 * A bullet marker at the start of a line. Glyph bullets may touch the text; "*", "-", "–" and
 * "—" need whitespace after them so "-5%" or "--flag" are not bullets.
 */
const BULLET_RE = /^\s*(?:[•●▪◦·‣○■□➢►▸✓✔]+\s*|[*–—-]\s+)/u;

export interface Stripped {
  bullet: boolean;
  text: string;
}

export function stripBullet(text: string): Stripped {
  const m = BULLET_RE.exec(text);
  if (!m) return { bullet: false, text: text.trim() };
  return { bullet: true, text: text.slice(m[0].length).trim() };
}

/**
 * Split `text` wherever `sep` matches outside (), [] and {}. Empty parts are dropped and parts
 * are trimmed; nothing else is removed, so brackets stay balanced.
 */
export function splitTopLevel(text: string, sep: RegExp): string[] {
  const sticky = new RegExp(sep.source, `${sep.flags.replace(/[gy]/g, "")}y`);
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  let i = 0;
  while (i < text.length) {
    const ch = text[i] as string;
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      sticky.lastIndex = i;
      const m = sticky.exec(text);
      if (m && m[0].length > 0) {
        parts.push(text.slice(start, i));
        i += m[0].length;
        start = i;
        continue;
      }
    }
    i++;
  }
  parts.push(text.slice(start));
  return parts.map((p) => p.trim()).filter((p) => p !== "");
}

/** Remove separators and spaces from both ends. Brackets are never touched. */
export function trimSeparators(text: string): string {
  return text.replace(/^[\s|•·,;:–—-]+|[\s|•·,;:–—-]+$/gu, "");
}

export interface Item {
  text: string;
  bullet: boolean;
}

/**
 * Group lines into items. A bullet line starts an item (marker stripped). A non-bullet line
 * directly after a bullet is a wrapped continuation of it, whatever its indentation, and is
 * joined with a space. With `joinPlain`, consecutive non-bullet lines are joined too (wrapped
 * paragraph); otherwise each starts its own item.
 */
export function bulletItems(lines: Line[], joinPlain = false): Item[] {
  const items: Item[] = [];
  for (const line of lines) {
    const s = stripBullet(line.text);
    if (s.text === "") continue;
    const last = items[items.length - 1];
    if (s.bullet) items.push({ text: s.text, bullet: true });
    else if (last && (last.bullet || joinPlain)) last.text = `${last.text} ${s.text}`;
    else items.push({ text: s.text, bullet: false });
  }
  return items;
}

/** Collapse runs of whitespace. */
export function squash(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** ", City, ST" at the end of a name ("Acme Ltd, Chicago, IL"): the name and the location. */
export function splitTrailingLocation(text: string): [string, string | null] {
  const m = /^(.*\S)\s*,\s*(\p{Lu}[\p{L}.' -]*,\s*\p{Lu}{2})$/u.exec(text);
  return m ? [m[1] as string, m[2] as string] : [text, null];
}
