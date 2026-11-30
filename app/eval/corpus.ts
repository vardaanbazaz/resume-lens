/**
 * Loads corpus cases from eval/corpus/ (committed) and eval/private/ (gitignored) and parses
 * them in memory with the same Node pdf.js setup as scripts/parse.ts. Nothing is written or sent.
 */

import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ParsedDocument, WarningCode } from "../src/core/models";
import { type CaseScore, type Gold, type Meta, scoreCase } from "./scoring";

export const REPO_ROOT = fileURLToPath(new URL("../../", import.meta.url));
export const CORPUS_DIR = join(REPO_ROOT, "eval", "corpus");
export const PRIVATE_DIR = join(REPO_ROOT, "eval", "private");
export const RESULTS_DIR = join(REPO_ROOT, "eval", "results");

export interface LoadedCase {
  dir: string;
  private: boolean;
  meta: Meta;
  gold: Gold;
}

export interface Skipped {
  id: string;
  private: boolean;
  reason: "draft" | "invalid";
}

export interface EvaluatedCase {
  id: string;
  split: Meta["split"];
  private: boolean;
  score: CaseScore;
  warnings: WarningCode[];
  /** ParseError code when the PDF could not be parsed; every scored field then fails. */
  error: string | null;
}

const SPLITS = new Set(["dev", "test"]);

/** Read every case folder under `root`. Drafts and malformed cases are skipped, not scored. */
export async function loadCases(
  root: string,
  isPrivate: boolean,
): Promise<{ cases: LoadedCase[]; skipped: Skipped[] }> {
  const cases: LoadedCase[] = [];
  const skipped: Skipped[] = [];
  if (!existsSync(root)) return { cases, skipped };
  const entries = (await readdir(root, { withFileTypes: true })).filter((e) => e.isDirectory());
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const dir = join(root, e.name);
    try {
      const meta = JSON.parse(await readFile(join(dir, "meta.json"), "utf8")) as Meta;
      const gold = JSON.parse(await readFile(join(dir, "gold.json"), "utf8")) as Gold;
      if (meta.draft === true) {
        skipped.push({ id: e.name, private: isPrivate, reason: "draft" });
        continue;
      }
      if (meta.id !== e.name || !SPLITS.has(meta.split) || !existsSync(join(dir, "resume.pdf"))) {
        throw new Error("invalid");
      }
      cases.push({ dir, private: isPrivate, meta, gold });
    } catch {
      skipped.push({ id: e.name, private: isPrivate, reason: "invalid" });
    }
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
  if (c.private) {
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
    private: c.private,
    score: scoreCase(c.gold, doc ?? EMPTY),
    warnings: doc ? doc.warnings.map((w) => w.code) : [],
    error,
  };
}
