import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CORPUS_DIR, evaluateCase, loadCases, REPO_ROOT } from "../eval/corpus";
import {
  type CaseScore,
  draftGold,
  failures,
  type Gold,
  matchEntries,
  normalizePhone,
  normalizeText,
  scoreCase,
  setF1,
} from "../eval/scoring";
import type { ParsedDocument, ResumeFields } from "../src/core/models";

type Doc = Pick<ParsedDocument, "resume" | "sections">;

function doc(resume: Partial<ResumeFields> = {}, kinds: string[] = []): Doc {
  return {
    sections: kinds.map((kind) => ({ kind }) as ParsedDocument["sections"][number]),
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
      ...resume,
    },
  };
}

function exp(title: string | null, organization: string | null, bullets = 1) {
  return {
    title,
    organization,
    location: null,
    start: null,
    end: null,
    dateRaw: null,
    bullets: Array.from({ length: bullets }, () => "x"),
    ambiguous: false,
    header: [],
  };
}

describe("normalisation", () => {
  it("case-folds, collapses whitespace and strips trailing punctuation", () => {
    expect(normalizeText("  Example   Widgets\tInc.  ")).toBe("example widgets inc");
    expect(normalizeText("B.E.")).toBe("b.e");
    expect(normalizeText("Dexie.js (IndexedDB)")).toBe("dexie.js (indexeddb)");
    expect(normalizeText("Done!?;")).toBe("done");
  });

  it("keeps only digits and a leading + in phones", () => {
    expect(normalizePhone("+1 (555) 010-0166")).toBe("+15550100166");
    expect(normalizePhone("555-0142")).toBe("5550142");
  });
});

describe("setF1", () => {
  it("is 1 for equal sets after normalisation, ignoring duplicates", () => {
    expect(setF1(["Go", "SQL"], ["sql", "go", "Go"])).toBe(1);
  });
  it("is 1 when both are empty and 0 when exactly one is", () => {
    expect(setF1([], [])).toBe(1);
    expect(setF1(["Go"], [])).toBe(0);
    expect(setF1([], ["Go"])).toBe(0);
  });
  it("is the harmonic mean of precision and recall", () => {
    // gold {a,b,c,d}, predicted {a,b,x}: P = 2/3, R = 1/2, F1 = 4/7
    expect(setF1(["a", "b", "c", "d"], ["a", "b", "x"])).toBeCloseTo(4 / 7);
  });
});

describe("matchEntries", () => {
  const scorers = { title: (g: string | null, p: { t: string }) => (g === p.t ? 1 : 0) };
  it("scores fields by order when counts agree", () => {
    const out: CaseScore = { observations: [], countErrors: [] };
    matchEntries(
      "projects",
      [{ title: "a" }, { title: "b" }],
      [{ t: "a" }, { t: "x" }],
      scorers,
      out,
    );
    expect(failures(out)).toEqual(["projects[1].title"]);
    expect(out.countErrors).toEqual([]);
  });
  it("fails every gold field and reports the count error when counts differ", () => {
    const out: CaseScore = { observations: [], countErrors: [] };
    matchEntries("projects", [{ title: "a" }, { title: "b" }], [{ t: "a" }], scorers, out);
    expect(failures(out)).toEqual(["projects.count", "projects[0].title", "projects[1].title"]);
    expect(out.countErrors).toEqual([{ section: "projects", gold: 2, predicted: 1 }]);
  });
});

describe("gold omission semantics", () => {
  const filled = doc(
    { name: "Ann", skills: { groups: [], all: ["Go"] }, experience: [exp("Dev", "Acme")] },
    ["header", "skills"],
  );

  it("does not score omitted keys", () => {
    expect(scoreCase({}, filled).observations).toEqual([]);
    const s = scoreCase({ experience: [{ title: "Dev" }] }, filled);
    expect(s.observations.map((o) => o.field)).toEqual(["experience.count", "experience[0].title"]);
  });

  it("treats null as 'must be null'", () => {
    expect(failures(scoreCase({ name: null }, filled))).toEqual(["name"]);
    expect(failures(scoreCase({ name: null }, doc()))).toEqual([]);
    expect(failures(scoreCase({ experience: [{ organization: null }] }, filled))).toEqual([
      "experience[0].organization",
    ]);
  });

  it("treats [] as 'must be empty'", () => {
    expect(failures(scoreCase({ skills: [], experience: [] }, filled))).toEqual([
      "skills",
      "experience.count",
    ]);
    expect(failures(scoreCase({ skills: [], experience: [] }, doc()))).toEqual([]);
  });

  it("never scores the parser's header section", () => {
    expect(failures(scoreCase({ sectionKinds: ["skills"] }, filled))).toEqual([]);
    expect(failures(scoreCase({ sectionKinds: [] }, doc({}, ["header"])))).toEqual([]);
  });

  it("builds a draft gold that scores 1.0 against its own document", () => {
    const g: Gold = draftGold(filled);
    expect(failures(scoreCase(g, filled))).toEqual([]);
  });
});

describe("corpus loading", () => {
  it("skips drafts and invalid cases", async () => {
    const root = await mkdtemp(join(tmpdir(), "rl-eval-"));
    try {
      await mkdir(join(root, "d"));
      await writeFile(join(root, "d", "resume.pdf"), "");
      await writeFile(join(root, "d", "gold.json"), "{}");
      await writeFile(
        join(root, "d", "meta.json"),
        JSON.stringify({ id: "d", split: "dev", draft: true }),
      );
      await mkdir(join(root, "bad"));
      await writeFile(join(root, "bad", "gold.json"), "{}");
      await writeFile(
        join(root, "bad", "meta.json"),
        JSON.stringify({ id: "bad", split: "train" }),
      );
      const { cases, skipped } = await loadCases(root, true);
      expect(cases).toEqual([]);
      expect(skipped).toEqual([
        { id: "bad", private: true, reason: "invalid" },
        { id: "d", private: true, reason: "draft" },
      ]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

/** (case, field) pairs listed in eval/KNOWN_FAILURES.md. */
async function knownFailures(): Promise<Set<string>> {
  const text = await readFile(join(REPO_ROOT, "eval", "KNOWN_FAILURES.md"), "utf8");
  const out = new Set<string>();
  for (const m of text.matchAll(/^- `([a-z0-9_-]+)` `([^`]+)`:/gm)) out.add(`${m[1]} ${m[2]}`);
  return out;
}

describe("seeded corpus", () => {
  it("has the expected cases, all non-draft and redistributable", async () => {
    const { cases, skipped } = await loadCases(CORPUS_DIR, false);
    expect(skipped).toEqual([]);
    expect(cases.map((c) => c.meta.id).sort()).toEqual([
      "aligned",
      "dense",
      "links",
      "single_column",
      "swapped",
      "table",
      "three_projects",
      "two_column",
      "word_bullets",
    ]);
    expect(cases.every((c) => c.meta.redistributable && c.meta.source === "synthetic")).toBe(true);
    expect(cases.filter((c) => c.meta.split === "test").map((c) => c.meta.id)).toContain("swapped");
  });

  it("dev cases score 1.0 except the failures listed in KNOWN_FAILURES.md", async () => {
    const { cases } = await loadCases(CORPUS_DIR, false);
    const dev = cases.filter((c) => c.meta.split === "dev");
    const devIds = new Set(dev.map((c) => c.meta.id));
    const seen = new Set<string>();
    for (const c of dev) {
      const r = await evaluateCase(c);
      expect(r.error).toBeNull();
      for (const f of failures(r.score)) seen.add(`${r.id} ${f}`);
    }
    const known = [...(await knownFailures())].filter((k) => devIds.has(k.split(" ")[0] ?? ""));
    expect([...seen].sort()).toEqual(known.sort());
  });
});
