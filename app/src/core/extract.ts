/**
 * PDF bytes -> pages of words and reading-ordered lines, in memory, via pdf.js.
 *
 * Real font names come from pdf.js' commonObjs, which are only populated after
 * page.getOperatorList() has run and only carry `name` when the document was opened with
 * fontExtraProperties: true. getTextContent() alone reports generic families ("sans-serif").
 */

import { ParseError } from "./errors";
import { clusterRows, orderPage } from "./layout";
import type { Line, PageLayout, Word } from "./models";
import type { PdfDocument, PdfjsLib, PdfLoadingTask, PdfPage, PdfTextItem } from "./pdfjs-types";
import {
  cleanText,
  type Fragment,
  isBoldFontName,
  isIconFontName,
  isItalicFontName,
  round2,
  splitItem,
  stripSubsetPrefix,
  wordsFromRow,
} from "./words";

/** Fraction of the font size above / below the baseline used for word boxes. */
const ASCENT = 0.8;
const DESCENT = 0.2;

const IMAGE_OPS = [
  "paintImageXObject",
  "paintInlineImageXObject",
  "paintInlineImageXObjectGroup",
  "paintImageXObjectRepeat",
  "paintImageMaskXObject",
  "paintImageMaskXObjectGroup",
  "paintImageMaskXObjectRepeat",
];

export interface FontInfo {
  name: string;
  bold: boolean;
  italic: boolean;
  iconFont: boolean;
}

export interface ExtractedPage {
  number: number;
  width: number;
  height: number;
  words: Word[];
  lines: Line[];
  layout: PageLayout;
}

function isTextItem(item: unknown): item is PdfTextItem {
  return typeof item === "object" && item !== null && "str" in item && "transform" in item;
}

function fontInfo(page: PdfPage, id: string): FontInfo {
  let raw: Record<string, unknown> | null = null;
  try {
    if (page.commonObjs.has(id)) raw = page.commonObjs.get(id) as Record<string, unknown>;
  } catch {
    raw = null;
  }
  const name = stripSubsetPrefix(typeof raw?.name === "string" ? raw.name : "");
  return {
    name,
    bold: isBoldFontName(name) || raw?.bold === true || raw?.black === true,
    italic: isItalicFontName(name) || raw?.italic === true,
    iconFont: isIconFontName(name),
  };
}

function imageCount(fnArray: number[], ops: Record<string, number>): number {
  const ids = new Set(IMAGE_OPS.map((k) => ops[k]).filter((v): v is number => v !== undefined));
  let n = 0;
  for (const fn of fnArray) if (ids.has(fn)) n++;
  return n;
}

export async function extractPage(
  page: PdfPage,
  number: number,
  ops: Record<string, number>,
): Promise<ExtractedPage> {
  const [vx0, vy0, vx1, vy1] = page.view as [number, number, number, number];
  const width = vx1 - vx0;
  const height = vy1 - vy0;

  const opList = await page.getOperatorList(); // populates commonObjs with font objects
  const content = await page.getTextContent();

  const fonts = new Map<string, FontInfo>();
  const fragments: Fragment[] = [];
  let seq = 0;
  const nextSeq = () => seq++;
  let pendingSpace = false;
  for (const item of content.items) {
    if (!isTextItem(item)) continue;
    if (item.str.trim() === "") {
      // pdf.js marks a gap with a whitespace-only item; empty strings are end-of-line markers.
      if (item.str !== "") pendingSpace = true;
      continue;
    }
    const [a, b, c, d, e, f] = item.transform as [number, number, number, number, number, number];
    if (Math.abs(b) > 0.01 || Math.abs(c) > 0.01 || a <= 0) continue; // rotated or mirrored text
    const size = Math.hypot(c, d) || Math.hypot(a, b);
    if (size <= 0) continue;
    let info = fonts.get(item.fontName);
    if (!info) {
      info = fontInfo(page, item.fontName);
      fonts.set(item.fontName, info);
    }
    const baseline = vy1 - f;
    const base = {
      top: baseline - ASCENT * size,
      bottom: baseline + DESCENT * size,
      size,
      fontName: info.name,
      bold: info.bold,
      italic: info.italic,
      iconFont: info.iconFont,
    };
    const text = cleanText(item.str, info.iconFont);
    fragments.push(...splitItem(base, text, e - vx0, item.width, nextSeq, pendingSpace));
    pendingSpace = false;
  }

  const words: Word[] = [];
  for (const row of clusterRows(fragments)) words.push(...wordsFromRow(row));
  for (const w of words) {
    w.x0 = round2(w.x0);
    w.x1 = round2(w.x1);
    w.top = round2(w.top);
    w.bottom = round2(w.bottom);
  }

  const { lines, gutterX } = orderPage(words, width, height, number);

  let iconGlyphs = 0;
  const iconFonts = new Set<string>();
  for (const w of words) {
    if (w.iconFont) {
      iconGlyphs += Array.from(w.text).length;
      iconFonts.add(w.fontName);
    }
  }

  const layout: PageLayout = {
    page: number,
    width: round2(width),
    height: round2(height),
    wordCount: words.length,
    lineCount: lines.length,
    columnCount: gutterX === null ? 1 : 2,
    gutterX,
    headerBandLineCount: lines.filter((l) => l.inHeaderBand).length,
    footerBandLineCount: lines.filter((l) => l.inFooterBand).length,
    imageCount: imageCount(opList.fnArray, ops),
    iconFont: { glyphCount: iconGlyphs, fontNames: [...iconFonts].sort() },
  };
  page.cleanup();
  return { number, width, height, words, lines, layout };
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** The spec allows the header anywhere in the first 1024 bytes; real files start with it. */
export function hasPdfMagic(bytes: Uint8Array): boolean {
  const end = Math.min(bytes.length, 1024) - PDF_MAGIC.length;
  for (let i = 0; i <= end; i++) {
    let ok = true;
    for (let j = 0; j < PDF_MAGIC.length; j++) {
      if (bytes[i + j] !== PDF_MAGIC[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

function errorName(err: unknown): string {
  return typeof err === "object" && err !== null && "name" in err ? String(err.name) : "";
}

/**
 * Open the document and extract every page. Limits must already have been checked on `bytes`.
 * The loading task is always destroyed, so pdf.js frees its worker-side state.
 */
export async function extractDocument(
  bytes: Uint8Array,
  pdfjs: PdfjsLib,
  maxPages: number,
): Promise<ExtractedPage[]> {
  let task: PdfLoadingTask;
  try {
    task = pdfjs.getDocument({
      data: bytes.slice(), // pdf.js may transfer (detach) the buffer it is given
      isEvalSupported: false,
      useWorkerFetch: false,
      fontExtraProperties: true,
      disableFontFace: true,
      stopAtErrors: false,
      verbosity: 0,
    });
  } catch {
    throw new ParseError("invalid_pdf");
  }
  try {
    let doc: PdfDocument;
    try {
      doc = await task.promise;
    } catch (err) {
      throw new ParseError(errorName(err) === "PasswordException" ? "encrypted" : "invalid_pdf");
    }
    if (doc.numPages === 0) throw new ParseError("empty");
    if (doc.numPages > maxPages) throw new ParseError("too_many_pages");
    const pages: ExtractedPage[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      try {
        pages.push(await extractPage(await doc.getPage(i), i, pdfjs.OPS));
      } catch (err) {
        if (err instanceof ParseError) throw err;
        throw new ParseError("invalid_pdf");
      }
    }
    return pages;
  } finally {
    await task.destroy().catch(() => undefined);
  }
}
