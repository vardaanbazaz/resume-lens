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
    "objective", "career objective", "about", "about me", "overview",
  ],
  experience: [
    "experience", "work experience", "professional experience", "employment",
    "employment history", "work history", "career history", "internships", "internship",
    "internship experience", "relevant experience", "industry experience",
  ],
  education: [
    "education", "academic background", "academics", "educational background",
    "educational qualifications", "academic qualifications", "education and training",
  ],
  skills: [
    "skills", "technical skills", "key skills", "core skills", "core competencies",
    "competencies", "technologies", "tech stack", "tools", "skills and tools",
    "tools and technologies", "skills and interests", "technical proficiency",
  ],
  projects: [
    "projects", "personal projects", "academic projects", "key projects", "selected projects",
    "side projects", "project experience",
  ],
  certifications: [
    "certifications", "certification", "certificates", "licenses and certifications",
    "courses", "certifications and courses", "courses and certifications", "training",
  ],
  achievements: [
    "achievements", "awards", "honors", "honours", "accomplishments",
    "awards and achievements", "honors and awards", "awards and honors",
  ],
  publications: ["publications", "research", "research experience", "papers"],
  activities: [
    "activities", "extracurricular activities", "extra curricular activities",
    "extracurriculars", "leadership", "leadership experience", "volunteering",
    "volunteer experience", "positions of responsibility", "community involvement",
  ],
  languages: ["languages", "language skills"],
  interests: ["interests", "hobbies", "hobbies and interests"],
  references: ["references"],
};

const LOOKUP = new Map<string, HeadingKind>();
/** Same phrases with spaces removed, for letter-spaced headings whose word gaps were lost. */
const COMPACT_LOOKUP = new Map<string, HeadingKind>();
for (const [kind, phrases] of Object.entries(HEADING_VOCABULARY) as [HeadingKind, string[]][]) {
  for (const p of phrases) {
    LOOKUP.set(p, kind);
    COMPACT_LOOKUP.set(p.replace(/ /g, ""), kind);
  }
}

export const MAX_HEADING_WORDS = 5;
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

export function classifyHeading(text: string): HeadingKind | null {
  const norm = normalizeHeading(text);
  const kind = LOOKUP.get(norm);
  if (kind) return kind;
  if (isLetterSpacedTokens(text.trim().split(/\s+/))) {
    return COMPACT_LOOKUP.get(norm.replace(/ /g, "")) ?? null;
  }
  return null;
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

function hasCue(line: Line, text: string, typo: Typography): boolean {
  return line.bold || line.size >= typo.bodySize + 1.0 || line.isUpper || text.endsWith(":");
}

/** [kind, title] when the line is a section heading, else null. */
export function headingKind(line: Line, typo: Typography): [SectionKind, string] | null {
  const raw = line.text.trim();
  const text = headingText(line);
  const words = text.split(/\s+/).filter(Boolean);
  const letterSpaced = isLetterSpacedTokens(raw.split(/\s+/).filter(Boolean));
  if (words.length === 0 || (words.length > MAX_HEADING_WORDS && !letterSpaced)) return null;
  const title = text.replace(/:+\s*$/, "").trim();

  const kind = classifyHeading(text) ?? (letterSpaced ? classifyHeading(raw) : null);
  if (kind !== null && (hasCue(line, text, typo) || !typo.styled)) return [kind, title];

  // Unknown heading: short, no digits or contact characters, strongly styled.
  if (words.length <= 4 && !/[\d@/|•,]/.test(text)) {
    const larger = line.size >= typo.bodySize + 1.0;
    const muchLarger = line.size >= typo.bodySize + 2.0;
    if ((line.isUpper && (line.bold || larger)) || (line.bold && muchLarger)) {
      return ["other", title];
    }
  }
  return null;
}

/**
 * Split lines (already in reading order) into sections. Page artifacts are skipped; indexes
 * refer to positions in `lines`.
 */
export function splitSections(lines: Line[]): Section[] {
  const content = lines.filter((l) => !l.isPageArtifact && l.text.trim() !== "");
  const typo = bodyTypography(content);
  const sections: Section[] = [];
  let current: Section | null = null;
  let seenKnown = false;
  lines.forEach((line, index) => {
    if (line.isPageArtifact || line.text.trim() === "") return;
    let found = headingKind(line, typo);
    if (found !== null && found[0] === "other" && !seenKnown) found = null;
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
