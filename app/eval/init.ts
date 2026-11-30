/**
 * `npm run eval:init -- <file.pdf> <id> [--private]` writes a DRAFT case: the PDF as
 * resume.pdf, gold.json built from parser output, and meta.json with draft: true. The scorer
 * skips drafts until a person has corrected gold.json by hand and removed "draft".
 *
 * Use --private for any real resume: the default target, eval/corpus/, is committed.
 * Refuses to overwrite an existing case. Prints only the written folder.
 */

import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { CORPUS_DIR, PRIVATE_DIR, REPO_ROOT } from "./corpus";
import { draftGold, type Meta } from "./scoring";

const USAGE = "usage: npm run eval:init -- <file.pdf> <id> [--private]\n";
const ID_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/;

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const isPrivate = args.includes("--private");
  const pos = args.filter((a) => !a.startsWith("--"));
  const unknown = args.filter((a) => a.startsWith("--") && a !== "--private");
  const [pdfPath, id] = pos;
  if (!pdfPath || !id || pos.length !== 2 || unknown.length) {
    process.stderr.write(USAGE);
    return 2;
  }
  if (!ID_RE.test(id)) {
    process.stderr.write("error: id must be lowercase letters, digits, '-' or '_'\n");
    return 2;
  }
  const dir = join(isPrivate ? PRIVATE_DIR : CORPUS_DIR, id);
  if (["resume.pdf", "gold.json", "meta.json"].some((f) => existsSync(join(dir, f)))) {
    process.stderr.write("error: that case already exists; nothing was written\n");
    return 1;
  }
  // pdf.js warnings go nowhere: the input may be a real resume.
  console.log = () => {};
  console.warn = () => {};
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { parsePdf, isParseError } = await import("../src/core/index");
  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await readFile(pdfPath));
  } catch {
    process.stderr.write("error: could not read the file\n");
    return 1;
  }
  let gold: ReturnType<typeof draftGold>;
  try {
    gold = draftGold(await parsePdf(bytes, pdfjs));
  } catch (err) {
    process.stderr.write(`error: ${isParseError(err) ? err.code : "unexpected failure"}\n`);
    return 1;
  }
  const meta: Meta = {
    id,
    split: "dev",
    source: isPrivate ? "real" : "synthetic",
    generator: "",
    licence: "",
    attribution: "",
    redistributable: false,
    notes:
      "DRAFT from parser output. Correct every field by hand, fill in the metadata, then remove draft.",
    draft: true,
  };
  await mkdir(dir, { recursive: true });
  await copyFile(pdfPath, join(dir, "resume.pdf"));
  await writeFile(join(dir, "gold.json"), `${JSON.stringify(gold, null, 2)}\n`);
  await writeFile(join(dir, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
  process.stdout.write(`wrote draft case ${relative(REPO_ROOT, dir)}/\n`);
  return 0;
}

process.exitCode = await main();
