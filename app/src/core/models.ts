/**
 * Parser output types. Plain data only (JSON-serialisable), shared by the worker, the UI and
 * the Node CLI.
 *
 * Coordinates are PDF points with the origin at the top-left of the page; `top` grows downward.
 */

export const PARSER_VERSION = "0.4.0-4";

export interface Word {
  text: string;
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  fontName: string;
  size: number;
  bold: boolean;
  italic: boolean;
  /** Glyphs from an icon font (FontAwesome, Material Icons, dingbats...). */
  iconFont: boolean;
}

/** A run of words on one line separated from its neighbours by a wide gap. */
export interface Segment {
  x0: number;
  x1: number;
  text: string;
  /** At least 60% of the segment's characters are bold / italic. */
  bold: boolean;
  italic: boolean;
}

export type Column = 0 | 1 | -1; // 0 = left/only column, 1 = right column, -1 = spans the page

export interface Line {
  page: number; // 1-based
  /** Words in left-to-right order, including icon-font words. */
  words: Word[];
  /** Text without icon-font glyphs. */
  text: string;
  /** Text including icon-font glyphs. */
  rawText: string;
  segments: Segment[];
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  /** Character-weighted median font size. */
  size: number;
  /** Most common font (by characters). */
  fontName: string;
  bold: boolean;
  italic: boolean;
  isUpper: boolean;
  column: Column;
  inHeaderBand: boolean;
  inFooterBand: boolean;
  /** e.g. a bare page number in the header or footer band. Excluded from sections. */
  isPageArtifact: boolean;
}

export interface Rect {
  x0: number;
  x1: number;
  top: number;
  bottom: number;
}

/** A link annotation (http(s) or mailto only), read in memory and never fetched. */
export interface LinkAnnotation {
  page: number;
  url: string;
  /** Top-left origin, like every other coordinate. */
  rect: Rect;
  /** Text of the (non-icon) words under the rect, in reading order; "" when none. */
  label: string;
}

export interface IconFontUsage {
  /** Number of icon-font glyphs (characters) on the page. */
  glyphCount: number;
  /** Names of the icon fonts used (subset prefix removed). Never glyph content. */
  fontNames: string[];
}

/** Layout signals per page. No resume text. */
export interface PageLayout {
  page: number;
  width: number;
  height: number;
  wordCount: number;
  lineCount: number;
  columnCount: 1 | 2;
  gutterX: number | null;
  headerBandLineCount: number;
  footerBandLineCount: number;
  /** Median top-to-top distance between rows of text; null with fewer than 3 rows. */
  linePitch: number | null;
  imageCount: number;
  iconFont: IconFontUsage;
  /** Number of emoji glyphs (characters) on the page. */
  emojiGlyphCount: number;
}

export type SectionKind =
  | "header"
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "achievements"
  | "publications"
  | "activities"
  | "languages"
  | "interests"
  | "references"
  | "other";

export interface Section {
  kind: SectionKind;
  /** Heading text as written (letter-spacing collapsed); null for the header section. */
  title: string | null;
  page: number;
  /** Index into ParsedDocument.lines of the heading line, null for the header section. */
  headingLine: number | null;
  /** Indexes into ParsedDocument.lines of the body lines. */
  lineIndexes: number[];
  /** Body line texts (same order as lineIndexes). */
  text: string[];
}

export type WarningCode =
  | "no_text"
  | "no_headings"
  | "icon_font_glyphs"
  | "emoji_glyphs"
  | "missing_spaces_suspected"
  | "no_name"
  | "no_contact"
  | "no_experience_section"
  | "experience_header_ambiguous";

/** Warnings carry fixed messages only, never resume content. */
export interface ParseWarning {
  code: WarningCode;
  message: string;
}

// ---- Fields (Phase 2B) ----------------------------------------------------------------------
// Every field is null or empty when it could not be found with confidence; nothing is guessed.

/**
 * A normalised date: "YYYY-MM", "YYYY" or "present". Ranges keep the text as written in
 * `dateRaw`.
 */
export type DateValue = string;

export type LinkKind = "linkedin" | "github" | "portfolio" | "other";

export interface ContactLink {
  kind: LinkKind;
  url: string;
  /** Visible text: the annotation's label, or the URL as written for text links. */
  label: string;
  source: "text" | "annotation";
}

export interface Contact {
  email: string | null;
  /** Digits only, with a leading "+" when the number was written with one. */
  phone: string | null;
  links: ContactLink[];
}

export interface SkillGroup {
  label: string;
  items: string[];
}

export interface Skills {
  /** "Label: a, b, c" lines. */
  groups: SkillGroup[];
  /** Every skill once (case-insensitive), in order of appearance. */
  all: string[];
}

export interface ExperienceEntry {
  title: string | null;
  organization: string | null;
  location: string | null;
  start: DateValue | null;
  end: DateValue | null;
  dateRaw: string | null;
  bullets: string[];
  /**
   * True when title and organisation could not be told apart. Both are then null and the
   * candidate strings stay in `header`.
   */
  ambiguous: boolean;
  /** Title / organisation candidate strings from the entry's header lines, in order. */
  header: string[];
}

export interface ProjectEntry {
  title: string | null;
  technologies: string[];
  start: DateValue | null;
  end: DateValue | null;
  dateRaw: string | null;
  bullets: string[];
}

export interface Score {
  raw: string;
  value: number;
  /** 10, 4, 5 or 100 (percentages); null when the scale was not written. */
  outOf: number | null;
}

export interface EducationEntry {
  institution: string | null;
  degree: string | null;
  field: string | null;
  start: DateValue | null;
  end: DateValue | null;
  score: Score | null;
  /** Coursework lines, "Completed July 2026" style notes and other leftover text. */
  notes: string[];
}

export interface ListEntry {
  text: string;
  date: DateValue | null;
}

export interface ResumeFields {
  name: string | null;
  contact: Contact;
  summary: string | null;
  skills: Skills;
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  education: EducationEntry[];
  publications: ListEntry[];
  certifications: ListEntry[];
}

export interface ParsedDocument {
  version: string;
  pageCount: number;
  /** All lines of all pages in reading order (page artifacts included, flagged). */
  lines: Line[];
  sections: Section[];
  layout: PageLayout[];
  /** Link annotations of every page (http(s) and mailto only). */
  links: LinkAnnotation[];
  resume: ResumeFields;
  warnings: ParseWarning[];
}
