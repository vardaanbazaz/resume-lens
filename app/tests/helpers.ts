import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { buildLine } from "../src/core/layout";
import type { Line, ParsedDocument, Word } from "../src/core/models";
import { parsePdf } from "../src/core/parse";

export { pdfjs };

export function fixture(name: string): Uint8Array {
  return new Uint8Array(
    readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))),
  );
}

const cache = new Map<string, Promise<ParsedDocument>>();

/** Parse a fixture once per test file. */
export function parseFixture(name: string): Promise<ParsedDocument> {
  let p = cache.get(name);
  if (!p) {
    p = parsePdf(fixture(name), pdfjs);
    cache.set(name, p);
  }
  return p;
}

export function lineTexts(doc: ParsedDocument): string[] {
  return doc.lines.map((l) => l.text);
}

export function findLine(doc: ParsedDocument, startsWith: string): Line {
  const line = doc.lines.find((l) => l.text.startsWith(startsWith));
  if (!line) throw new Error(`no line starting with ${JSON.stringify(startsWith)}`);
  return line;
}

export interface SynthWordStyle {
  bold?: boolean | undefined;
  italic?: boolean | undefined;
}

export interface SynthOptions extends SynthWordStyle {
  top?: number;
  x0?: number;
  size?: number;
  page?: number;
  /** Per-word style overrides by index. */
  wordStyles?: SynthWordStyle[];
  /** A right-aligned segment ending at `x1` (default 558). */
  right?: { text: string; x1?: number } & SynthWordStyle;
}

/** A synthetic line built from words with simple geometry (0.5 x size per character). */
export function synthLine(text: string, opts: SynthOptions = {}): Line {
  const size = opts.size ?? 10;
  const top = opts.top ?? 100;
  const words: Word[] = [];
  const push = (token: string, x: number, style: SynthWordStyle): number => {
    const w = Array.from(token).length * size * 0.5;
    words.push({
      text: token,
      x0: x,
      x1: x + w,
      top,
      bottom: top + size,
      fontName: "Test",
      size,
      bold: style.bold ?? false,
      italic: style.italic ?? false,
      iconFont: false,
    });
    return x + w + size * 0.3;
  };
  let x = opts.x0 ?? 54;
  text
    .split(" ")
    .filter(Boolean)
    .forEach((token, i) => {
      x = push(token, x, { bold: opts.bold, italic: opts.italic, ...opts.wordStyles?.[i] });
    });
  if (opts.right) {
    const tokens = opts.right.text.split(" ");
    const width =
      tokens.reduce((n, t) => n + Array.from(t).length * size * 0.5, 0) +
      (tokens.length - 1) * size * 0.3;
    let rx = (opts.right.x1 ?? 558) - width;
    for (const t of tokens) rx = push(t, rx, opts.right);
  }
  return buildLine(words, opts.page ?? 1, 0);
}
