/**
 * Skills: "Label: a, b, c" lines become groups; every item also goes into a flat,
 * de-duplicated list. Items are split on commas, pipes, semicolons and bullets outside
 * parentheses, so "Dexie.js (IndexedDB)" and "PostgreSQL (with PostGIS, TimescaleDB)" stay whole.
 */

import type { Line, SkillGroup, Skills } from "../models";
import { splitTopLevel, squash, stripBullet } from "./text";

const ITEM_SEP_RE = /\s*[,;|•·▪]\s*/;
/** Table headers and proficiency words that sit next to skills but are not skills. */
const NOT_SKILLS = new Set([
  "skill",
  "skills",
  "level",
  "proficiency",
  "rating",
  "experience",
  "years",
  "beginner",
  "basic",
  "elementary",
  "intermediate",
  "advanced",
  "expert",
  "proficient",
  "fluent",
  "native",
  "familiar",
]);
/** Last words of a group label ("Programming Languages", "Tools"), never of a skill. */
const CATEGORY_NOUNS = new Set([
  "languages",
  "language",
  "tools",
  "frameworks",
  "technologies",
  "libraries",
  "databases",
  "platforms",
  "skills",
  "proficiencies",
]);
const MAX_ITEM_CHARS = 60;
const MAX_ITEM_WORDS = 6;

/** Split a list of skills; sentences, proficiency words and table headers are dropped. */
export function splitSkillItems(text: string): string[] {
  const out: string[] = [];
  for (const part of splitTopLevel(text, ITEM_SEP_RE)) {
    const item = squash(part.replace(/^(?:and|&)\s+/i, "").replace(/[.:]+$/, ""));
    if (item === "" || item.length > MAX_ITEM_CHARS) continue;
    // Rule lines ("---") and other separators carry no letter or digit.
    if (!/[\p{L}\p{N}]/u.test(item)) continue;
    const words = item.toLowerCase().split(" ");
    if (CATEGORY_NOUNS.has(words[words.length - 1] as string) && words.length <= 3) continue;
    if (item.split(" ").length > MAX_ITEM_WORDS) continue;
    if (NOT_SKILLS.has(item.toLowerCase())) continue;
    out.push(item);
  }
  return out;
}

/** "Languages: Go, Python" -> ["Languages", "Go, Python"]; null without a short label. */
export function splitLabel(text: string): [string, string] | null {
  const m = /^([^:,()|]{1,40}?)\s*:\s*(.*)$/.exec(text);
  if (!m) return null;
  const label = squash(m[1] ?? "");
  if (label === "" || label.split(" ").length > 4) return null;
  return [label, (m[2] ?? "").trim()];
}

interface OpenGroup {
  label: string;
  raw: string;
  x0: number;
}

/** A piece of an unlabelled line, with the x position of its left edge. */
interface Part {
  text: string;
  x0: number;
}

/** An unlabelled line: one part per segment (table cells sit in separate segments). */
interface PlainLine {
  parts: Part[];
}

/** "Languages   C, Python, Go": a short label column and a comma list, with no colon. */
function tabularLabel(line: Line): [string, string] | null {
  if (line.segments.length !== 2) return null;
  const [label, list] = line.segments as [Line["segments"][number], Line["segments"][number]];
  if (/[,;|•]/.test(label.text) || label.text.split(/\s+/).length > 4) return null;
  return splitTopLevel(list.text, ITEM_SEP_RE).length >= 2 ? [label.text.trim(), list.text] : null;
}

export function extractSkills(lines: Line[]): Skills {
  const groups: OpenGroup[] = [];
  /** Groups and plain lines in order of appearance, for the flat list. */
  const order: Array<OpenGroup | PlainLine> = [];
  let open: OpenGroup | null = null;
  /** The bullet line (and its continuation lines) that wrapped text attaches to. */
  let lastBullet: PlainLine | null = null;

  for (const line of lines) {
    const { bullet, text } = stripBullet(line.text);
    if (text === "") continue;
    const labelled = splitLabel(text) ?? tabularLabel(line);
    if (labelled) {
      open = { label: labelled[0], raw: labelled[1], x0: line.x0 };
      groups.push(open);
      order.push(open);
      lastBullet = null;
      continue;
    }
    // A wrapped label line: the previous one ended with a separator or this one is indented.
    if (!bullet && open && (/[,;|(]\s*$/.test(open.raw) || line.x0 > open.x0 + 2)) {
      open.raw = `${open.raw} ${text}`;
      continue;
    }
    open = null;
    const segments = line.segments.length > 0 ? line.segments : [{ text, x0: line.x0 }];
    // A non-bullet line right after a bullet continues it ("• Excel, Power" / "BI, Tableau").
    // With bullets in several columns, each segment continues the part to its left.
    const mixedRow =
      bullet &&
      stripBullet(segments[0]?.text ?? "").text !== "" &&
      segments.slice(1).some((seg) => !stripBullet(seg.text).bullet);
    if ((!bullet || mixedRow) && lastBullet) {
      const prior = [...lastBullet.parts];
      for (const seg of segments) {
        const s = stripBullet(seg.text);
        if (s.text === "") continue;
        if (s.bullet) {
          lastBullet.parts.push({ text: s.text, x0: seg.x0 });
          continue;
        }
        // The nearest part of the rows above that starts at or left of this segment.
        let target: Part | undefined;
        for (const p of prior) if (p.x0 <= seg.x0 + 2 && p.x0 >= (target?.x0 ?? -1)) target = p;
        target ??= prior[prior.length - 1];
        if (target) target.text = `${target.text} ${s.text}`;
        else lastBullet.parts.push({ text: s.text, x0: seg.x0 });
      }
      continue;
    }
    const plain: PlainLine = {
      parts: segments
        .map((seg) => ({ text: stripBullet(seg.text).text, x0: seg.x0 }))
        .filter((p) => p.text !== ""),
    };
    order.push(plain);
    lastBullet = bullet ? plain : null;
  }

  const itemsOf = new Map<OpenGroup, string[]>(groups.map((g) => [g, splitSkillItems(g.raw)]));
  const out: SkillGroup[] = groups
    .map((g) => ({ label: g.label, items: itemsOf.get(g) ?? [] }))
    .filter((g) => g.items.length > 0);
  const all: string[] = [];
  const seen = new Set<string>();
  const itemsOfEntry = (o: OpenGroup | PlainLine): string[] =>
    "parts" in o ? o.parts.flatMap((p) => splitSkillItems(p.text)) : (itemsOf.get(o) ?? []);
  for (const item of order.flatMap(itemsOfEntry)) {
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    all.push(item);
  }
  return { groups: out, all };
}
