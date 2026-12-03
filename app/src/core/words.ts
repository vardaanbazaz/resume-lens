/**
 * Text fragments -> words.
 *
 * Word breaks are decided from geometry, not from space glyphs: many PDFs (LaTeX output in
 * particular) position each word with explicit moves and never draw a space. Two adjacent
 * fragments on the same row join into one word only when the horizontal gap between them is
 * below WORD_GAP_FACTOR x font size.
 *
 * pdf.js sometimes merges several drawn words into one text item, inserting spaces itself.
 * Whitespace inside such an item is honoured as a break (its true gap is not known). A
 * whitespace-only item between two fragments (pdf.js marks a gap that way, e.g. at a font
 * change) is honoured when the real gap is at least SPACED_GAP_FACTOR x size, which covers
 * tightly justified spaces below WORD_GAP_FACTOR without letting kerning split words.
 */

import type { Word } from "./models";

/**
 * A gap of at least this fraction of the font size separates two words on geometry alone.
 * Inter-letter gaps (kerning, tracking) sit well below 0.1 x size; ordinary inter-word gaps are
 * about 0.25-0.4 x size. TeX can shrink a space to about 0.22 em in tightly justified lines;
 * those are caught by pdf.js' own space markers (see SPACED_GAP_FACTOR), not by this rule.
 */
export const WORD_GAP_FACTOR = 0.25;

/** With a pdf.js whitespace marker between two fragments, this smaller gap already breaks. */
export const SPACED_GAP_FACTOR = 0.1;

/** Fonts whose glyphs are icons, not text. */
export const ICON_FONT_RE = /awesome|icon|material|glyph/i;
/**
 * Fonts that Word and other editors use for list bullets (Symbol, Wingdings, ZapfDingbats).
 * Their single glyphs are bullets, so they become "•" in text instead of counting as icons.
 */
export const BULLET_FONT_RE = /symbol|dingbat|wingding|zapf/i;
const BOLD_RE = /bold|black|heavy|semibold|demibold|extrabold|[-,]bd$|cmbx|cmb\d/i;
const ITALIC_RE = /italic|oblique|[-,]it$|boldit|cmti|cmsl|slanted/i;
const SUBSET_PREFIX_RE = /^[A-Z]{6}\+/;

export function stripSubsetPrefix(fontName: string): string {
  return fontName.replace(SUBSET_PREFIX_RE, "");
}

export function isBoldFontName(fontName: string): boolean {
  return BOLD_RE.test(fontName);
}

export function isItalicFontName(fontName: string): boolean {
  return ITALIC_RE.test(fontName);
}

export function isIconFontName(fontName: string): boolean {
  return ICON_FONT_RE.test(fontName);
}

/** Emoji fonts (Noto Color Emoji, Segoe UI Emoji, Apple Color Emoji). */
export const EMOJI_FONT_RE = /emoji/i;

export function isEmojiFontName(fontName: string): boolean {
  return EMOJI_FONT_RE.test(fontName);
}

export function isBulletFontName(fontName: string): boolean {
  return !isIconFontName(fontName) && BULLET_FONT_RE.test(fontName);
}

/** In a bullet font, every single-glyph token is a bullet; longer runs (e.g. Greek) stay. */
export function bulletFontText(text: string): string {
  return text.replace(/\S+/gu, (tok) => (Array.from(tok).length === 1 ? BULLET : tok));
}

/** A piece of text from a single pdf.js text item, positioned on the page (top-left origin). */
export interface Fragment {
  text: string;
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  size: number;
  fontName: string;
  bold: boolean;
  italic: boolean;
  iconFont: boolean;
  /** From a bullet font (Symbol, Wingdings, ZapfDingbats); always a word of its own. */
  bulletFont?: boolean;
  /** Position in content-stream order. */
  seq: number;
  /** Whitespace separated this fragment from the previous one inside the same text item. */
  breakBefore: boolean;
  /** A whitespace-only pdf.js item came directly before this fragment in content order. */
  spaceBefore: boolean;
}

const BULLET = "•";

/** Private-use code points in ordinary fonts are almost always bullet glyphs. */
export function cleanText(text: string, iconFont: boolean): string {
  if (iconFont) return text;
  let out = "";
  for (const ch of text) {
    const cp = ch.codePointAt(0) ?? 0;
    out += cp >= 0xe000 && cp <= 0xf8ff ? BULLET : ch;
  }
  return out;
}

/**
 * Split one text item into whitespace-free fragments. Positions inside an item are estimated
 * in proportion to character count, because pdf.js does not report per-glyph positions.
 */
export function splitItem(
  base: Omit<Fragment, "text" | "x0" | "x1" | "seq" | "breakBefore" | "spaceBefore">,
  str: string,
  x: number,
  width: number,
  nextSeq: () => number,
  spaceBefore = false,
): Fragment[] {
  const chars = Array.from(str);
  if (chars.length === 0) return [];
  const charWidth = width / chars.length;
  const out: Fragment[] = [];
  let i = 0;
  let sawSpace = false;
  while (i < chars.length) {
    if (/\s/.test(chars[i] ?? "")) {
      sawSpace = out.length > 0 || sawSpace;
      i++;
      continue;
    }
    const start = i;
    while (i < chars.length && !/\s/.test(chars[i] ?? "")) i++;
    const text = chars.slice(start, i).join("");
    out.push({
      ...base,
      text,
      x0: x + start * charWidth,
      x1: x + i * charWidth,
      seq: nextSeq(),
      breakBefore: out.length > 0 && sawSpace,
      spaceBefore: out.length === 0 && spaceBefore,
    });
    sawSpace = false;
  }
  return out;
}

function weightedMajority(frags: Fragment[], pick: (f: Fragment) => boolean): boolean {
  let total = 0;
  let yes = 0;
  for (const f of frags) {
    const n = Array.from(f.text).length;
    total += n;
    if (pick(f)) yes += n;
  }
  return total > 0 && yes / total >= 0.5;
}

function toWord(frags: Fragment[]): Word {
  let main = frags[0] as Fragment;
  for (const f of frags) if (f.text.length > main.text.length) main = f;
  return {
    text: frags.map((f) => f.text).join(""),
    x0: Math.min(...frags.map((f) => f.x0)),
    x1: Math.max(...frags.map((f) => f.x1)),
    top: Math.min(...frags.map((f) => f.top)),
    bottom: Math.max(...frags.map((f) => f.bottom)),
    fontName: main.fontName,
    size: round2(main.size),
    bold: weightedMajority(frags, (f) => f.bold),
    italic: weightedMajority(frags, (f) => f.italic),
    iconFont: main.iconFont,
  };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function isBreak(a: Fragment, b: Fragment): boolean {
  if (a.iconFont !== b.iconFont) return true; // icons often sit ~1pt from their label
  if ((a.bulletFont ?? false) !== (b.bulletFont ?? false)) return true;
  if (b.breakBefore && b.seq === a.seq + 1) return true;
  const gap = b.x0 - a.x1;
  const size = Math.max(a.size, b.size);
  if (b.spaceBefore && b.seq === a.seq + 1 && gap >= SPACED_GAP_FACTOR * size) return true;
  return gap >= WORD_GAP_FACTOR * size;
}

/** Fake bold: the same fragment drawn twice with a tiny offset. */
function isOverprint(a: Fragment, b: Fragment): boolean {
  return a.text === b.text && Math.abs(a.x0 - b.x0) < 1 && Math.abs(a.top - b.top) < 1;
}

/**
 * Join fragments of one row (any order) into words, left to right.
 */
export function wordsFromRow(row: Fragment[]): Word[] {
  const sorted = [...row].sort((a, b) => a.x0 - b.x0 || a.seq - b.seq);
  const words: Word[] = [];
  let current: Fragment[] = [];
  let prev: Fragment | null = null;
  for (const f of sorted) {
    if (prev && isOverprint(prev, f)) {
      for (const c of current) if (c === prev) c.bold = true;
      continue;
    }
    if (prev && isBreak(prev, f)) {
      words.push(toWord(current));
      current = [];
    }
    current.push(f);
    prev = f;
  }
  if (current.length) words.push(toWord(current));
  return words;
}

/**
 * One emoji: an emoji-presentation character, or a text-default one made emoji by U+FE0F,
 * with skin-tone modifiers and ZWJ joins. Plain symbols used as bullets (✓ ➢ ► ▪) have neither
 * emoji presentation nor U+FE0F, so they stay text.
 */
const EMOJI_RE =
  /(?:\p{Emoji_Presentation}|\p{Emoji}\uFE0F)(?:\p{Emoji_Modifier}|\uFE0F|\u200D(?:\p{Emoji_Presentation}|\p{Emoji}\uFE0F?))*/gu;

/** A word that is an emoji glyph rather than a glyph from an icon font. */
export function isEmojiWord(w: Word): boolean {
  return w.iconFont && (isEmojiFontName(w.fontName) || !isIconFontName(w.fontName));
}

/**
 * Emoji in ordinary text become words of their own, flagged as icon glyphs, so Line.text leaves
 * them out and Line.rawText keeps them. Glyph positions inside a word are estimated in
 * proportion to character count, like everywhere else in this file.
 */
export function splitEmoji(words: Word[]): Word[] {
  const out: Word[] = [];
  for (const w of words) {
    if (w.iconFont || !/\p{Emoji}/u.test(w.text)) {
      out.push(w);
      continue;
    }
    const chars = Array.from(w.text);
    const charWidth = (w.x1 - w.x0) / chars.length;
    // Code-point offsets of each emoji cluster inside the word.
    const pieces: Array<{ from: number; to: number; emoji: boolean }> = [];
    let cursor = 0;
    for (const m of w.text.matchAll(EMOJI_RE)) {
      const from = Array.from(w.text.slice(0, m.index)).length;
      const to = from + Array.from(m[0]).length;
      if (from > cursor) pieces.push({ from: cursor, to: from, emoji: false });
      pieces.push({ from, to, emoji: true });
      cursor = to;
    }
    if (pieces.length === 0) {
      out.push(w);
      continue;
    }
    if (cursor < chars.length) pieces.push({ from: cursor, to: chars.length, emoji: false });
    for (const p of pieces) {
      out.push({
        ...w,
        text: chars.slice(p.from, p.to).join(""),
        x0: round2(w.x0 + p.from * charWidth),
        x1: round2(w.x0 + p.to * charWidth),
        iconFont: p.emoji,
      });
    }
  }
  return out;
}
