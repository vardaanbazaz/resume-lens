/**
 * Entry point of core: PDF bytes -> ParsedDocument. Pure TypeScript, no DOM; the caller passes
 * the pdf.js module for its environment (browser build in the worker, legacy build in Node).
 */

import { MAX_BYTES, MAX_PAGES, ParseError } from "./errors";
import { type ExtractedPage, extractDocument, hasPdfMagic } from "./extract";
import { extractResume, type FieldsResult } from "./fields/index";
import {
  type Line,
  PARSER_VERSION,
  type ParsedDocument,
  type ParseWarning,
  type Section,
  type WarningCode,
} from "./models";
import type { PdfjsLib } from "./pdfjs-types";
import { splitSections } from "./sections";

/** Tokens at least this long (letters only, after trimming punctuation) look glued. */
export const LONG_TOKEN_CHARS = 16;
/** Share of long tokens above which missing spaces are suspected. */
export const LONG_TOKEN_SHARE = 0.08;
/** Below this many candidate tokens the share is too noisy to judge. */
const MIN_TOKENS_FOR_SPACING_CHECK = 10;

const WARNING_MESSAGES: Record<WarningCode, string> = {
  no_text: "No extractable text was found; the PDF may be a scanned image.",
  no_headings: "No section headings were recognised.",
  icon_font_glyphs:
    "Glyphs from an icon font were found; they are excluded from the text but an ATS may read them as stray characters.",
  emoji_glyphs: "Emoji were found; an ATS may read them as stray characters.",
  missing_spaces_suspected:
    "Many very long words were found; spaces between words may be missing from the PDF.",
  no_name: "No name was found at the top of the first page.",
  no_contact: "No email address, phone number or profile link was found in the header.",
  no_experience_section: "No experience section was found.",
  experience_header_ambiguous:
    "For at least one experience entry, the job title and the organisation could not be told apart.",
};

function warning(code: WarningCode): ParseWarning {
  return { code, message: WARNING_MESSAGES[code] };
}

/** Is a large share of ordinary tokens implausibly long (words glued together)? */
export function missingSpacesSuspected(lines: Line[]): boolean {
  let candidates = 0;
  let long = 0;
  for (const ln of lines) {
    for (const w of ln.words) {
      if (w.iconFont) continue;
      // URLs, emails and paths are legitimately long.
      if (/[@/\\]|:\/\/|\.(com|org|net|io|dev)\b/i.test(w.text)) continue;
      const core = w.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      if (!/^\p{L}+$/u.test(core)) continue;
      candidates++;
      if (Array.from(core).length >= LONG_TOKEN_CHARS) long++;
    }
  }
  return candidates >= MIN_TOKENS_FOR_SPACING_CHECK && long / candidates >= LONG_TOKEN_SHARE;
}

export function buildWarnings(
  pages: ExtractedPage[],
  sections: Section[],
  fieldWarnings: WarningCode[] = [],
): ParseWarning[] {
  const out: ParseWarning[] = [];
  const wordCount = pages.reduce((n, p) => n + p.words.length, 0);
  if (wordCount === 0) return [warning("no_text")];
  if (!sections.some((s) => s.kind !== "header" && s.kind !== "other")) {
    out.push(warning("no_headings"));
  }
  if (pages.some((p) => p.layout.iconFont.glyphCount > 0)) out.push(warning("icon_font_glyphs"));
  if (pages.some((p) => p.layout.emojiGlyphCount > 0)) out.push(warning("emoji_glyphs"));
  if (missingSpacesSuspected(pages.flatMap((p) => p.lines))) {
    out.push(warning("missing_spaces_suspected"));
  }
  for (const code of fieldWarnings) {
    if (!out.some((w) => w.code === code)) out.push(warning(code));
  }
  return out;
}

/** Validate size and magic bytes before pdf.js sees the data. */
export function checkBytes(bytes: Uint8Array): void {
  if (bytes.length === 0) throw new ParseError("empty");
  if (bytes.length > MAX_BYTES) throw new ParseError("too_large");
  if (!hasPdfMagic(bytes)) throw new ParseError("not_pdf");
}

export async function parsePdf(bytes: Uint8Array, pdfjs: PdfjsLib): Promise<ParsedDocument> {
  checkBytes(bytes);
  const pages = await extractDocument(bytes, pdfjs, MAX_PAGES);
  const lines = pages.flatMap((p) => p.lines);
  const sections = splitSections(lines);
  const links = pages.flatMap((p) => p.links);
  const fields: FieldsResult = extractResume({
    lines,
    sections,
    links,
    firstPageHeight: pages[0]?.height ?? 0,
  });
  return {
    version: PARSER_VERSION,
    pageCount: pages.length,
    lines,
    sections,
    layout: pages.map((p) => p.layout),
    links,
    resume: fields.resume,
    warnings: buildWarnings(pages, sections, fields.warnings),
  };
}
