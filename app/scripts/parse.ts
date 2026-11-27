/**
 * Node CLI: `npm run parse -- <file.pdf>` prints a summary as JSON on stdout:
 * { resume, warnings, sections: [{ kind, title, lineCount }], layout }, without words or lines.
 * `npm run parse -- <file.pdf> --full` prints the whole ParsedDocument.
 *
 * Reads the file into memory and writes nothing to disk. pdf.js prints its own warnings with
 * console.log, so console.log is pointed at stderr before pdf.js is loaded; stdout carries only
 * the JSON result.
 */

import { readFile } from "node:fs/promises";

console.log = (...args: unknown[]) => console.error(...args);

const USAGE = "usage: npm run parse -- <file.pdf> [--full]\n";

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const full = args.includes("--full");
  const files = args.filter((a) => !a.startsWith("--"));
  const unknown = args.filter((a) => a.startsWith("--") && a !== "--full");
  const path = files[0];
  if (!path || files.length > 1 || unknown.length > 0) {
    process.stderr.write(USAGE);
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
    const output = full
      ? result
      : {
          resume: result.resume,
          warnings: result.warnings,
          sections: result.sections.map((s) => ({
            kind: s.kind,
            title: s.title,
            lineCount: s.lineIndexes.length,
          })),
          layout: result.layout,
        };
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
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
