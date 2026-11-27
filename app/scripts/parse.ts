/**
 * Node CLI: `npm run parse -- <file.pdf>` prints the ParsedDocument as JSON on stdout.
 *
 * Reads the file into memory and writes nothing to disk. pdf.js prints its own warnings with
 * console.log, so console.log is pointed at stderr before pdf.js is loaded; stdout carries only
 * the JSON result.
 */

import { readFile } from "node:fs/promises";

console.log = (...args: unknown[]) => console.error(...args);

async function main(): Promise<number> {
  const path = process.argv[2];
  if (!path) {
    process.stderr.write("usage: npm run parse -- <file.pdf>\n");
    return 2;
  }
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { parsePdf, isParseError } = await import("../src/core/index");
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await readFile(path));
  } catch {
    process.stderr.write("error: could not read the file\n");
    return 1;
  }
  try {
    const result = await parsePdf(bytes, pdfjs);
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return 0;
  } catch (err) {
    if (isParseError(err)) {
      process.stderr.write(`error: ${err.code}: ${err.message}\n`);
      return 1;
    }
    process.stderr.write("error: unexpected failure\n");
    return 1;
  }
}

process.exitCode = await main();
