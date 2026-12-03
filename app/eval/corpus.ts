/**
 * Loads corpus cases from eval/corpus/ (committed), eval/local-only/ (gitignored templates that
 * may not be redistributed) and eval/private/ (gitignored real resumes) and parses them in memory
 * with the same Node pdf.js setup as scripts/parse.ts. Nothing is written or sent.
 */

import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ParsedDocument, WarningCode } from "../src/core/models";
import { type CaseScore, type Gold, type Meta, scoreCase, validateCase } from "./scoring";

export const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const CORPUS_DIR = join(REPO_ROOT, "eval", "corpus");
export const LOCAL_DIR = join(REPO_ROOT, "eval", "local-only");
export const GENERATED_DIR = join(REPO_ROOT, "eval", "generated");
export const PRIVATE_DIR = join(REPO_ROOT, "eval", "private");
export const RESULTS_DIR = join(REPO_ROOT, "eval", "results");

/** Which corpus root a case came from. Only "private" cases hold real people's data. */
export type Root = "corpus" | "local" | "private" | "generated";

export interface LoadedCase {
  dir: string;
  root: Root;
  meta: Meta;
  gold: Gold;
}

export interface Skipped {
  id: string;
  root: Root;
  reason: "draft" | "invalid";
  /** Why an invalid case was rejected (names the offending key); null for drafts. */
  error: string | null;
}

export interface EvaluatedCase {
  id: string;
  split: Meta["split"];
  root: Root;
  score: CaseScore;
  /** Generated cases only: structural and per-case axes from meta.json. */
  axes?: Record<string, string> | undefined;
  warnings: WarningCode[];
  /** ParseError code when the PDF could not be parsed; every scored field then fails. */
  error: string | null;
}

/** Read every case folder under `root`. Drafts and invalid cases are skipped and reported. */
export async function loadCases(
  dirPath: string,
  root: Root,
): Promise<{ cases: LoadedCase[]; skipped: Skipped[] }> {
  const cases: LoadedCase[] = [];
  const skipped: Skipped[] = [];
  if (!existsSync(dirPath)) return { cases, skipped };
  const entries = (await readdir(dirPath, { withFileTypes: true })).filter((e) => e.isDirectory());
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const dir = join(dirPath, e.name);
    let meta: Meta;
    let gold: Gold;
    try {
      meta = JSON.parse(await readFile(join(dir, "meta.json"), "utf8")) as Meta;
      gold = JSON.parse(await readFile(join(dir, "gold.json"), "utf8")) as Gold;
    } catch {
      skipped.push({
        id: e.name,
        root,
        reason: "invalid",
        error: "unreadable meta.json or gold.json",
      });
      continue;
    }
    if (meta.draft === true) {
      skipped.push({ id: e.name, root, reason: "draft", error: null });
      continue;
    }
    const error =
      validateCase(e.name, meta, gold) ??
      (existsSync(join(dir, "resume.pdf")) ? null : "resume.pdf is missing");
    if (error) skipped.push({ id: e.name, root, reason: "invalid", error });
    else cases.push({ dir, root, meta, gold });
  }
  return { cases, skipped };
}

const EMPTY: Pick<ParsedDocument, "resume" | "sections"> = {
  sections: [],
  resume: {
    name: null,
    contact: { email: null, phone: null, links: [] },
    summary: null,
    skills: { groups: [], all: [] },
    experience: [],
    projects: [],
    education: [],
    publications: [],
    certifications: [],
  },
};

type Console = Pick<typeof console, "log" | "warn" | "error" | "info" | "debug">;

/** Parse and score one case. For private cases pdf.js console output is swallowed entirely. */
export async function evaluateCase(c: LoadedCase): Promise<EvaluatedCase> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { parsePdf, isParseError } = await import("../src/core/index");
  const saved: Console = { ...console };
  if (c.root === "private") {
    const quiet = (): void => {};
    Object.assign(console, { log: quiet, warn: quiet, error: quiet, info: quiet, debug: quiet });
  }
  let doc: Pick<ParsedDocument, "resume" | "sections" | "warnings"> | null = null;
  let error: string | null = null;
  try {
    doc = await parsePdf(new Uint8Array(await readFile(join(c.dir, "resume.pdf"))), pdfjs);
  } catch (err) {
    error = isParseError(err) ? err.code : "unexpected";
  } finally {
    Object.assign(console, saved);
  }
  return {
    id: c.meta.id,
    split: c.meta.split,
    root: c.root,
    score: scoreCase(c.gold, doc ?? EMPTY),
    axes: c.meta.axes,
    warnings: doc ? doc.warnings.map((w) => w.code) : [],
    error,
  };
}
