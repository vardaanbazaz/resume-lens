import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import type { Line, ParsedDocument } from "../src/core/models";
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
