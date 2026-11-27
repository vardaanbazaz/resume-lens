/**
 * Parser output types. Plain data only (JSON-serialisable), shared by the worker, the UI and
 * the Node CLI.
 *
 * Coordinates are PDF points with the origin at the top-left of the page; `top` grows downward.
 */

export const PARSER_VERSION = "0.2.0-2a";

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
  imageCount: number;
  iconFont: IconFontUsage;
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
  | "missing_spaces_suspected";

/** Warnings carry fixed messages only, never resume content. */
export interface ParseWarning {
  code: WarningCode;
  message: string;
}

export interface ParsedDocument {
  version: string;
  pageCount: number;
  /** All lines of all pages in reading order (page artifacts included, flagged). */
  lines: Line[];
  sections: Section[];
  layout: PageLayout[];
  warnings: ParseWarning[];
}
