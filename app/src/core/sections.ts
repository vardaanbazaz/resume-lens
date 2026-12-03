/**
 * Split reading-ordered lines into sections. Port of reference/python sections.py.
 *
 * A line is a heading when its whole normalised text is in the heading vocabulary and it
 * carries a typographic cue (bold, larger than body text, uppercase, trailing colon). Documents
 * with no styling at all accept vocabulary matches alone. Short, strongly styled lines outside
 * the vocabulary become "other" sections, but only after a known heading, so the name line is
 * never a section. Content before the first heading is the "header" section.
 *
 * Addition over the reference: letter-spaced headings ("W O R K  E X P E R I E N C E") keep
 * their word boundaries, recovered from the wider gaps between letter groups.
 */

import type { Line, Section, SectionKind, Word } from "./models";

type HeadingKind = Exclude<SectionKind, "header" | "other">;

// biome-ignore format: compact phrase lists read better than one phrase per line
export const HEADING_VOCABULARY: Record<HeadingKind, readonly string[]> = {
  summary: [
    "summary", "professional summary", "career summary", "profile", "professional profile",
    "objective", "career objective", "about", "about me", "overview", "executive summary",
    "personal statement", "career profile", "summary of qualifications",
  ],
  experience: [
    "experience", "work experience", "professional experience", "employment",
    "employment history", "work history", "career history", "internships", "internship",
    "internship experience", "relevant experience", "industry experience",
    "recent work experience", "job related experience", "professional background",
    "work experience and internships",
  ],
  education: [
    "education", "academic background", "academics", "educational background",
    "educational qualifications", "academic qualifications", "education and training",
    "education details", "educational details", "academic record", "qualifications",
  ],
  skills: [
    "skills", "technical skills", "key skills", "core skills", "core competencies",
    "competencies", "technologies", "tech stack", "tools", "skills and tools",
    "tools and technologies", "skills and interests", "technical proficiency",
    "coursework and skills", "skills summary", "skills and abilities", "areas of expertise",
    "expertise", "technical expertise",
  ],
  projects: [
    "projects", "personal projects", "academic projects", "key projects", "selected projects",
    "side projects", "project experience", "project summary", "project summaries",
    "project work", "projects summary",
  ],
  certifications: [
    "certifications", "certification", "certificates", "licenses and certifications",
    "courses", "certifications and courses", "courses and certifications", "training",
    "licenses", "licences", "training and certifications", "job related training",
  ],
  achievements: [
    "achievements", "awards", "honors", "honours", "accomplishments",
    "awards and achievements", "honors and awards", "awards and honors", "scholarships",
    "awards and scholarships", "awards and recognition",
  ],
  publications: ["publications", "research", "research experience", "papers"],
  activities: [
    "activities", "extracurricular activities", "extra curricular activities",
    "extracurriculars", "leadership", "leadership experience", "volunteering",
    "volunteer experience", "positions of responsibility", "community involvement",
    "extracurricular", "co curricular activities", "community service",
  ],
  languages: ["languages", "language skills"],
  interests: ["interests", "hobbies", "hobbies and interests", "interests and hobbies"],
  references: ["references", "reference"],
};

/**
 * Words that qualify a heading without changing what the section is ("Recent Work Experience",
 * "Job Related Training", "Key Skills"). They are dropped from the front before lookup.
 */
const HEADING_MODIFIERS = new Set([
  "recent",
  "relevant",
  "selected",
  "key",
  "other",
  "additional",
  "professional",
  "related",
  "notable",
  "technical",
  "core",
  "previous",
  "past",
  "job",
]);

/** Naive singular form, applied to vocabulary and heading alike so "Skills" = "Skill". */
function singular(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (/(?:ss|us|is)$/.test(word) || !word.endsWith("s")) return word;
  return word.slice(0, -1);
}

/** Normalised, singularised heading text with leading qualifier words removed. */
function canonical(text: string): string {
  const words = normalizeHeading(text).split(" ").filter(Boolean).map(singular);
  let start = 0;
  while (start < words.length - 1 && HEADING_MODIFIERS.has(words[start] as string)) start++;
  return words.slice(start).join(" ");
}

const LOOKUP = new Map<string, HeadingKind>();
/** Same phrases with spaces removed, for letter-spaced headings whose word gaps were lost. */
const COMPACT_LOOKUP = new Map<string, HeadingKind>();
for (const [kind, phrases] of Object.entries(HEADING_VOCABULARY) as [HeadingKind, string[]][]) {
  for (const p of phrases) {
    LOOKUP.set(canonical(p), kind);
    COMPACT_LOOKUP.set(p.replace(/ /g, ""), kind);
  }
}

export const MAX_HEADING_WORDS = 5;
/** A compound heading ("Skills, Languages and Interests") may be longer. */
const MAX_COMPOUND_HEADING_WORDS = 9;
const COMPOUND_SPLIT_RE = /\s*(?:[/,&|;]|\band\b)\s*/i;
/** In a letter-spaced line, a gap this many times the median letter gap separates words. */
const LETTER_SPACED_WORD_GAP_RATIO = 1.8;

function isLetterSpacedTokens(tokens: string[]): boolean {
  return tokens.length >= 3 && tokens.every((t) => Array.from(t).length === 1);
}

/** "W O R K  E X P E R I E N C E" -> "WORK EXPERIENCE" (double spaces mark word breaks). */
function collapseLetterSpacedText(text: string): string {
  const tokens = text.trim().split(/\s+/);
  if (!isLetterSpacedTokens(tokens)) return text.trim();
  return text
    .trim()
    .split(/\s{2,}/)
    .map((g) => g.replace(/\s+/g, ""))
    .join(" ");
}

/** Lowercase, undo letter-spacing, drop punctuation, '&' -> 'and'. */
export function normalizeHeading(text: string): string {
  return collapseLetterSpacedText(text)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface HeadingMatch {
  kind: HeadingKind;
  /** Matched through the parts of a compound heading rather than the whole text. */
  compound: boolean;
}

/**
 * Kind of a heading text. A compound heading ("Coursework / Skills", "Technical Skills, Language
 * Skills, and Interests") takes the kind of its first part that is in the vocabulary, provided
 * at least half of its parts are.
 */
export function matchHeading(text: string): HeadingMatch | null {
  const whole = LOOKUP.get(canonical(text));
  if (whole) return { kind: whole, compound: false };
  if (isLetterSpacedTokens(text.trim().split(/\s+/))) {
    const kind = COMPACT_LOOKUP.get(normalizeHeading(text).replace(/ /g, ""));
    return kind ? { kind, compound: false } : null;
  }
  const parts = text.split(COMPOUND_SPLIT_RE).filter((p) => p.trim() !== "");
  if (parts.length < 2) return null;
  const kinds = parts.map((p) => LOOKUP.get(canonical(p)));
  const known = kinds.filter((k): k is HeadingKind => k !== undefined);
  if (known.length * 2 < parts.length) return null;
  return { kind: known[0] as HeadingKind, compound: true };
}

export function classifyHeading(text: string): HeadingKind | null {
  return matchHeading(text)?.kind ?? null;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  if (s.length === 0) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

/**
 * Heading text of a line, with letter-spacing collapsed using word geometry: letters are
 * grouped into words wherever the gap is clearly wider than the typical letter gap.
 */
export function headingText(line: Line): string {
  const words: Word[] = line.words.filter((w) => !w.iconFont);
  const tokens = words.map((w) => w.text);
  if (!isLetterSpacedTokens(tokens)) return line.text.trim();
  const gaps: number[] = [];
  for (let i = 1; i < words.length; i++) {
    gaps.push((words[i] as Word).x0 - (words[i - 1] as Word).x1);
  }
  const typical = median(gaps);
  let out = tokens[0] ?? "";
  for (let i = 1; i < tokens.length; i++) {
    const gap = gaps[i - 1] ?? 0;
    out += gap > LETTER_SPACED_WORD_GAP_RATIO * typical && gap > 0 ? ` ${tokens[i]}` : tokens[i];
  }
  return out;
}

export interface Typography {
  bodySize: number;
  /** Does the document use any bold or size variation at all? */
  styled: boolean;
}

export function bodyTypography(lines: Line[]): Typography {
  if (lines.length === 0) return { bodySize: 0, styled: false };
  const sizes: number[] = [];
  for (const ln of lines) {
    const n = Math.max(Array.from(ln.text).length, 1);
    for (let i = 0; i < n; i++) sizes.push(ln.size);
  }
  const body = median(sizes);
  const styled = lines.some((ln) => ln.bold || Math.abs(ln.size - body) >= 1.0);
  return { bodySize: body, styled };
}

/** Relative size margin for a heading in a document whose body text is small (9 pt vs 10 pt). */
const HEADING_SIZE_RATIO = 1.1;

function hasCue(line: Line, text: string, typo: Typography): boolean {
  return (
    line.bold ||
    line.size >= typo.bodySize + 1.0 ||
    (line.size > typo.bodySize && line.size >= typo.bodySize * HEADING_SIZE_RATIO) ||
    line.isUpper ||
    text.endsWith(":")
  );
}

/** A line made only of rule characters ("---", "___", "====") separates sections. */
export function isRuleLine(text: string): boolean {
  return /^[\s\-–—_=*~.·•]{3,}$/u.test(text);
}

/** A gap above a heading at least this many times the median line pitch isolates it. */
const ISOLATION_RATIO = 1.5;
/** A centred line's middle sits within this share of the column width from the column middle. */
const CENTRE_TOLERANCE = 0.04;
/** A centred heading is narrower than this share of the column. */
const CENTRE_MAX_WIDTH = 0.6;

/** Where a line sits among its neighbours; lets typography decide when text styling cannot. */
export interface HeadingContext {
  /** Previous line on the same page and in the same column, else null. */
  prev: Line | null;
  next: Line | null;
  /** Median top-to-top distance between consecutive lines (0 when unknown). */
  pitch: number;
  /** Horizontal extent of the page column the line is in. */
  left: number;
  right: number;
  prevWasHeading: boolean;
}

function isAlone(line: Line): boolean {
  return line.segments.length <= 1;
}

/** Larger gap above than the usual line pitch, or nothing above in the column. */
function isIsolated(line: Line, ctx: HeadingContext): boolean {
  if (ctx.prev === null) return true;
  return ctx.pitch > 0 && line.top - ctx.prev.top >= ISOLATION_RATIO * ctx.pitch;
}

function isCentred(line: Line, ctx: HeadingContext): boolean {
  const width = ctx.right - ctx.left;
  if (width <= 0 || !isAlone(line)) return false;
  const mid = (line.x0 + line.x1) / 2;
  return (
    line.x1 - line.x0 <= CENTRE_MAX_WIDTH * width &&
    Math.abs(mid - (ctx.left + ctx.right) / 2) <= CENTRE_TOLERANCE * width
  );
}

/** The line starts with an emoji or icon glyph that Line.text leaves out. */
function isIconLed(line: Line): boolean {
  return line.words[0]?.iconFont === true && line.text.trim() !== "";
}

/** [kind, title] when the line is a section heading, else null. */
export function headingKind(
  line: Line,
  typo: Typography,
  ctx?: HeadingContext,
): [SectionKind, string] | null {
  const raw = line.text.trim();
  const text = headingText(line);
  const words = text.split(/\s+/).filter(Boolean);
  const letterSpaced = isLetterSpacedTokens(raw.split(/\s+/).filter(Boolean));
  if (words.length === 0) return null;
  const title = text.replace(/:+\s*$/, "").trim();

  const match = matchHeading(text) ?? (letterSpaced ? matchHeading(raw) : null);
  const maxWords = match?.compound ? MAX_COMPOUND_HEADING_WORDS : MAX_HEADING_WORDS;
  if (words.length > maxWords && !letterSpaced) return null;
  const ruleAbove = ctx?.prev != null && isRuleLine(ctx.prev.text.trim());
  const ruleBelow = ctx?.next != null && isRuleLine(ctx.next.text.trim());
  if (match !== null) {
    const typographic =
      ctx !== undefined &&
      (isIsolated(line, ctx) || isCentred(line, ctx) || ruleAbove || ruleBelow);
    if (hasCue(line, text, typo) || !typo.styled || typographic) return [match.kind, title];
    return null;
  }

  // Unknown heading: short, no digits or contact characters, strongly styled or set apart.
  if (words.length <= 4 && !/[\d@/|•,]/.test(text) && !/[.]$/.test(text)) {
    const larger = line.size >= typo.bodySize + 1.0;
    const muchLarger = line.size >= typo.bodySize + 2.0;
    if ((line.isUpper && (line.bold || larger)) || (line.bold && muchLarger)) {
      return ["other", title];
    }
    if (ctx === undefined) return null;
    // A rule above it, or an underline directly below a line with space above it.
    if (ruleAbove || (ruleBelow && isIsolated(line, ctx))) return ["other", title];
    // Upper-case, alone, with space above it: a heading even without bold or a larger size.
    if (line.isUpper && words.length <= 3 && isIsolated(line, ctx)) return ["other", title];
    if (isIconLed(line) && isIsolated(line, ctx)) return ["other", title];
    // Much larger than its neighbours and not directly under another heading.
    if (
      muchLarger &&
      line.size >= typo.bodySize * 1.15 &&
      !ctx.prevWasHeading &&
      (ctx.prev === null || line.size > ctx.prev.size + 1) &&
      (ctx.next === null || line.size > ctx.next.size + 1)
    ) {
      return ["other", title];
    }
  }
  return null;
}

/** Per-line neighbours, line pitch and column extents for typographic heading cues. */
function contextsOf(content: Line[]): Map<Line, Omit<HeadingContext, "prevWasHeading">> {
  const out = new Map<Line, Omit<HeadingContext, "prevWasHeading">>();
  const sameFlow = (a: Line, b: Line) => a.page === b.page && a.column === b.column;
  const diffs: number[] = [];
  for (let i = 1; i < content.length; i++) {
    const a = content[i - 1] as Line;
    const b = content[i] as Line;
    if (sameFlow(a, b) && b.top > a.top) diffs.push(b.top - a.top);
  }
  const pitch = median(diffs);
  const extents = new Map<string, [number, number]>();
  for (const l of content) {
    const key = `${l.page}:${l.column}`;
    const e = extents.get(key);
    if (e) extents.set(key, [Math.min(e[0], l.x0), Math.max(e[1], l.x1)]);
    else extents.set(key, [l.x0, l.x1]);
  }
  content.forEach((l, i) => {
    const prev = content[i - 1];
    const next = content[i + 1];
    const [left, right] = extents.get(`${l.page}:${l.column}`) as [number, number];
    out.set(l, {
      prev: prev && sameFlow(prev, l) ? prev : null,
      next: next && sameFlow(next, l) ? next : null,
      pitch,
      left,
      right,
    });
  });
  return out;
}

/**
 * Split lines (already in reading order) into sections. Page artifacts are skipped; indexes
 * refer to positions in `lines`.
 */
export function splitSections(lines: Line[]): Section[] {
  const content = lines.filter((l) => !l.isPageArtifact && l.text.trim() !== "");
  const typo = bodyTypography(content);
  const contexts = contextsOf(content);
  let prevWasHeading = false;
  const sections: Section[] = [];
  let current: Section | null = null;
  let seenKnown = false;
  lines.forEach((line, index) => {
    if (line.isPageArtifact || line.text.trim() === "") return;
    // Rule lines ("---") only separate sections; they belong to none of them.
    if (isRuleLine(line.text.trim())) return;
    const base = contexts.get(line);
    const ctx = base && { ...base, prevWasHeading };
    let found = headingKind(line, typo, ctx);
    if (found !== null && found[0] === "other" && !seenKnown) found = null;
    prevWasHeading = found !== null;
    if (found !== null) {
      seenKnown = seenKnown || found[0] !== "other";
      current = {
        kind: found[0],
        title: found[1],
        page: line.page,
        headingLine: index,
        lineIndexes: [],
        text: [],
      };
      sections.push(current);
      return;
    }
    if (current === null) {
      current = {
        kind: "header",
        title: null,
        page: line.page,
        headingLine: null,
        lineIndexes: [],
        text: [],
      };
      sections.push(current);
    }
    current.lineIndexes.push(index);
    current.text.push(line.text);
  });
  return sections;
}
