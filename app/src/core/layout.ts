/**
 * Geometry: rows, runs, column gutter and reading order. Port of the frozen Python reference
 * (reference/python/src/resume_lens/parsing/extract.py) with the same thresholds.
 */

import type { Column, Line, Segment, Word } from "./models";
import { round2 } from "./words";

export interface Box {
  x0: number;
  x1: number;
  top: number;
  bottom: number;
}

/** Gutter search is limited to the middle of the page. */
export const GUTTER_SEARCH_MIN = 0.25;
export const GUTTER_SEARCH_MAX = 0.75;
/**
 * Header / footer bands. A line is in a band only when (a) it sits in the outer BAND_FRACTION of
 * the page AND is separated from the body by blank space wider than BAND_GAP_FACTOR x the median
 * line pitch, or (b) on multi-page documents, its digit-normalised text repeats at the same
 * vertical position (within BAND_REPEAT_TOLERANCE pt) on at least BAND_REPEAT_MIN_PAGES pages.
 */
export const BAND_FRACTION = 0.08;
export const BAND_GAP_FACTOR = 2.5;
export const BAND_REPEAT_TOLERANCE = 3;
export const BAND_REPEAT_MIN_PAGES = 2;
/** Line tops closer than this belong to one row when measuring line pitch. */
const ROW_MERGE_TOLERANCE = 1;
/**
 * A gap wider than max(SEGMENT_MIN_GAP, SEGMENT_GAP_FACTOR x size) starts a new segment
 * (tab stops, right-aligned dates or locations).
 */
export const SEGMENT_GAP_FACTOR = 1.2;
export const SEGMENT_MIN_GAP = 10;
/** Runs for gutter search: words closer than max(6, 0.8 x size) belong to one run. */
const RUN_GAP_FACTOR = 0.8;
const RUN_MIN_GAP = 6;

const PAGE_NUMBER_RE = /^(page\s*)?\d{1,3}(\s*(of|\/)\s*\d{1,3})?$/i;

/** Group boxes whose vertical extents overlap into rows, top to bottom, each sorted by x. */
export function clusterRows<T extends Box>(items: T[]): T[][] {
  const sorted = [...items].sort(
    (a, b) => Math.round(a.top * 10) - Math.round(b.top * 10) || a.x0 - b.x0,
  );
  const rows: T[][] = [];
  let ref: [number, number] | null = null;
  for (const w of sorted) {
    if (ref !== null) {
      const overlap = Math.min(ref[1], w.bottom) - Math.max(ref[0], w.top);
      const h = Math.max(w.bottom - w.top, 0.1);
      if (overlap >= 0.5 * Math.min(ref[1] - ref[0], h)) {
        rows[rows.length - 1]?.push(w);
        continue;
      }
    }
    rows.push([w]);
    ref = [w.top, w.bottom];
  }
  return rows.map((r) => r.sort((a, b) => a.x0 - b.x0));
}

interface Run {
  x0: number;
  x1: number;
  words: Word[];
}

function runs(row: Word[]): Run[] {
  const out: Run[] = [];
  for (const w of row) {
    const last = out[out.length - 1];
    if (last && w.x0 - last.x1 <= Math.max(RUN_MIN_GAP, RUN_GAP_FACTOR * w.size)) {
      last.x1 = Math.max(last.x1, w.x1);
      last.words.push(w);
    } else {
      out.push({ x0: w.x0, x1: w.x1, words: [w] });
    }
  }
  return out;
}

/**
 * x position of a vertical gutter between two text columns, or null. A position qualifies when
 * few rows have a run of text crossing it and enough rows and words sit on each side.
 */
export function findGutter(words: Word[], width: number): number | null {
  if (words.length < 20 || width <= 0) return null;
  const rows = clusterRows(words).map(runs);
  const nRows = rows.length;
  if (nRows < 6) return null;
  const total = words.length;
  const lo = Math.floor(width * GUTTER_SEARCH_MIN);
  const hi = Math.floor(width * GUTTER_SEARCH_MAX);
  const allowedCross = Math.max(1, Math.floor(0.08 * nRows));
  const minSideRows = Math.max(3, Math.floor(0.2 * nRows));

  const valid: number[] = [];
  for (let x = lo; x <= hi; x++) {
    let cross = 0;
    let leftRows = 0;
    let rightRows = 0;
    let leftWords = 0;
    let rightWords = 0;
    for (const rr of rows) {
      let hasLeft = false;
      let hasRight = false;
      for (const r of rr) {
        if (r.x0 < x && x < r.x1) cross++;
        else if (r.x1 <= x) {
          hasLeft = true;
          leftWords += r.words.length;
        } else {
          hasRight = true;
          rightWords += r.words.length;
        }
      }
      if (hasLeft) leftRows++;
      if (hasRight) rightRows++;
      if (cross > allowedCross) break;
    }
    if (
      cross <= allowedCross &&
      leftRows >= minSideRows &&
      rightRows >= minSideRows &&
      leftWords >= 0.2 * total &&
      rightWords >= 0.2 * total
    ) {
      valid.push(x);
    }
  }
  if (valid.length === 0) return null;

  // Widest contiguous band of valid positions; the gutter is its centre.
  let best: [number, number] = [valid[0] as number, valid[0] as number];
  let start = valid[0] as number;
  let prev = start;
  for (const x of valid.slice(1)) {
    if (x !== prev + 1) {
      if (prev - start > best[1] - best[0]) best = [start, prev];
      start = x;
    }
    prev = x;
  }
  if (prev - start > best[1] - best[0]) best = [start, prev];
  if (best[1] - best[0] < 4) return null; // narrower than ~4pt is just a word gap
  return (best[0] + best[1]) / 2;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  if (s.length === 0) return 0;
  return s.length % 2 ? (s[mid] as number) : ((s[mid - 1] as number) + (s[mid] as number)) / 2;
}

function charCount(text: string): number {
  return Math.max(Array.from(text).length, 1);
}

/** A line or segment is bold / italic when at least this share of its characters is. */
const LINE_STYLE_SHARE = 0.6;

function styleShare(words: Word[], pick: (w: Word) => boolean): number {
  let total = 0;
  let yes = 0;
  for (const w of words) {
    const n = charCount(w.text);
    total += n;
    if (pick(w)) yes += n;
  }
  return total > 0 ? yes / total : 0;
}

export function segmentsOf(words: Word[]): Segment[] {
  const textWords = words.filter((w) => !w.iconFont);
  const out: Segment[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) {
      out.push({
        x0: round2((cur[0] as Word).x0),
        x1: round2(Math.max(...cur.map((w) => w.x1))),
        text: cur.map((w) => w.text).join(" "),
        bold: styleShare(cur, (w) => w.bold) >= LINE_STYLE_SHARE,
        italic: styleShare(cur, (w) => w.italic) >= LINE_STYLE_SHARE,
      });
    }
    cur = [];
  };
  for (const w of textWords) {
    const prev = cur[cur.length - 1];
    if (
      prev &&
      w.x0 - prev.x1 > Math.max(SEGMENT_MIN_GAP, SEGMENT_GAP_FACTOR * Math.max(prev.size, w.size))
    ) {
      flush();
    }
    cur.push(w);
  }
  flush();
  return out;
}

export function buildLine(words: Word[], page: number, column: Column): Line {
  const sorted = [...words].sort((a, b) => a.x0 - b.x0);
  const textWords = sorted.filter((w) => !w.iconFont);
  const styleWords = textWords.length ? textWords : sorted;
  const sizes: number[] = [];
  const fontChars = new Map<string, number>();
  let total = 0;
  let boldChars = 0;
  let italicChars = 0;
  for (const w of styleWords) {
    const n = charCount(w.text);
    for (let i = 0; i < n; i++) sizes.push(w.size);
    fontChars.set(w.fontName, (fontChars.get(w.fontName) ?? 0) + n);
    total += n;
    if (w.bold) boldChars += n;
    if (w.italic) italicChars += n;
  }
  let fontName = "";
  let best = -1;
  for (const [name, n] of fontChars) {
    if (n > best) {
      best = n;
      fontName = name;
    }
  }
  const text = textWords.map((w) => w.text).join(" ");
  const letters = Array.from(text).filter((c) => c.toLowerCase() !== c.toUpperCase());
  return {
    page,
    words: sorted,
    text,
    rawText: sorted.map((w) => w.text).join(" "),
    segments: segmentsOf(sorted),
    x0: round2(Math.min(...sorted.map((w) => w.x0))),
    x1: round2(Math.max(...sorted.map((w) => w.x1))),
    top: round2(Math.min(...sorted.map((w) => w.top))),
    bottom: round2(Math.max(...sorted.map((w) => w.bottom))),
    size: round2(median(sizes)),
    fontName,
    bold: total > 0 && boldChars / total >= LINE_STYLE_SHARE,
    italic: total > 0 && italicChars / total >= LINE_STYLE_SHARE,
    isUpper: letters.length >= 2 && letters.every((c) => c === c.toUpperCase()),
    column,
    inHeaderBand: false,
    inFooterBand: false,
    isPageArtifact: false,
  };
}

function linesFromWords(words: Word[], page: number, column: Column): Line[] {
  return clusterRows(words).map((row) => buildLine(row, page, column));
}

/**
 * Two-column reading order. Rows that genuinely span the gutter (full-width header) are
 * barriers; between barriers the whole left column is emitted before the whole right column.
 */
function orderWithGutter(words: Word[], gutter: number, width: number, page: number): Line[] {
  const out: Line[] = [];
  let left: Word[] = [];
  let right: Word[] = [];
  const flush = () => {
    out.push(...linesFromWords(left, page, 0), ...linesFromWords(right, page, 1));
    left = [];
    right = [];
  };
  const spanMargin = 0.12 * width;
  for (const row of clusterRows(words)) {
    const rr = runs(row);
    const isBarrier = rr.some((r) => r.x0 < gutter - spanMargin && r.x1 > gutter + spanMargin);
    if (isBarrier) {
      flush();
      out.push(buildLine(row, page, -1));
      continue;
    }
    for (const r of rr) {
      // A run that slightly crosses the gutter goes to the side holding most of it.
      if ((r.x0 + r.x1) / 2 < gutter) left.push(...r.words);
      else right.push(...r.words);
    }
  }
  flush();
  return out;
}

export interface PageLines {
  lines: Line[];
  gutterX: number | null;
}

/** Reading-ordered lines for one page. Band flags are set later by markBands. */
export function orderPage(words: Word[], width: number, page: number): PageLines {
  const gutter = findGutter(words, width);
  const lines =
    gutter === null ? linesFromWords(words, page, 0) : orderWithGutter(words, gutter, width, page);
  return { lines, gutterX: gutter === null ? null : round2(gutter) };
}

interface Row {
  top: number;
  bottom: number;
  lines: Line[];
}

/** Lines grouped by top (two-column lines on one baseline share a row), top to bottom. */
function rowsByTop(lines: Line[]): Row[] {
  const sorted = [...lines].sort((a, b) => a.top - b.top);
  const rows: Row[] = [];
  for (const ln of sorted) {
    const last = rows[rows.length - 1];
    if (last && ln.top - last.top <= ROW_MERGE_TOLERANCE) {
      last.lines.push(ln);
      last.bottom = Math.max(last.bottom, ln.bottom);
    } else {
      rows.push({ top: ln.top, bottom: ln.bottom, lines: [ln] });
    }
  }
  return rows;
}

/** Median top-to-top distance between consecutive rows, or null with fewer than 3 rows. */
export function linePitch(lines: Line[]): number | null {
  const rows = rowsByTop(lines.filter((l) => l.text.trim() !== ""));
  if (rows.length < 3) return null;
  const diffs: number[] = [];
  for (let i = 1; i < rows.length; i++) {
    diffs.push((rows[i] as Row).top - (rows[i - 1] as Row).top);
  }
  return round2(median(diffs));
}

/** Rows [0..k] of `rows` that form an isolated band inside `inBand`, or []. */
function isolatedEdge(rows: Row[], inBand: (r: Row) => boolean, minGap: number): Row[] {
  let best = -1;
  for (let k = 0; k < rows.length - 1; k++) {
    const r = rows[k] as Row;
    if (!inBand(r)) break;
    const next = rows[k + 1] as Row;
    if (next.top - r.bottom > minGap) best = k;
  }
  return rows.slice(0, best + 1);
}

export interface BandPage {
  page: number;
  height: number;
  lines: Line[];
}

function repeatKey(text: string): string {
  return text.trim().toLowerCase().replace(/\d+/g, "#").replace(/\s+/g, " ");
}

/**
 * Set inHeaderBand / inFooterBand / isPageArtifact on every line of the document. Bare page
 * numbers ("3", "Page 2 of 4") inside a band are page artifacts.
 */
export function markBands(pages: BandPage[]): void {
  for (const p of pages) {
    for (const ln of p.lines) {
      ln.inHeaderBand = false;
      ln.inFooterBand = false;
      ln.isPageArtifact = false;
    }
    const content = p.lines.filter((l) => l.text.trim() !== "");
    const pitch = linePitch(content);
    if (pitch === null || pitch <= 0) continue;
    const minGap = BAND_GAP_FACTOR * pitch;
    const rows = rowsByTop(content);
    const headerLimit = p.height * BAND_FRACTION;
    const footerLimit = p.height * (1 - BAND_FRACTION);
    for (const r of isolatedEdge(rows, (x) => x.bottom <= headerLimit, minGap)) {
      for (const ln of r.lines) ln.inHeaderBand = true;
    }
    // Bottom edge: walk upwards, so mirror the rows (bottom/top swapped).
    const mirrored: Row[] = [...rows]
      .reverse()
      .map((r) => ({ top: p.height - r.bottom, bottom: p.height - r.top, lines: r.lines }));
    for (const r of isolatedEdge(mirrored, (x) => p.height - x.bottom >= footerLimit, minGap)) {
      for (const ln of r.lines) ln.inFooterBand = true;
    }
  }

  if (pages.length >= BAND_REPEAT_MIN_PAGES) {
    const seen = new Map<string, Array<{ page: number; top: number }>>();
    for (const p of pages) {
      for (const ln of p.lines) {
        const key = repeatKey(ln.text);
        if (key === "") continue;
        const list = seen.get(key) ?? [];
        list.push({ page: p.page, top: ln.top });
        seen.set(key, list);
      }
    }
    for (const p of pages) {
      for (const ln of p.lines) {
        const list = seen.get(repeatKey(ln.text));
        if (!list) continue;
        const pagesHere = new Set(
          list.filter((o) => Math.abs(o.top - ln.top) <= BAND_REPEAT_TOLERANCE).map((o) => o.page),
        );
        if (pagesHere.size < BAND_REPEAT_MIN_PAGES) continue;
        if (ln.top < p.height / 2) ln.inHeaderBand = true;
        else ln.inFooterBand = true;
      }
    }
  }

  for (const p of pages) {
    for (const ln of p.lines) {
      if ((ln.inHeaderBand || ln.inFooterBand) && PAGE_NUMBER_RE.test(ln.text.trim())) {
        ln.isPageArtifact = true;
      }
    }
  }
}
