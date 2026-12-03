import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CORPUS_DIR, evaluateCase, LOCAL_DIR, loadCases, REPO_ROOT } from "../eval/corpus";
import { runEval } from "../eval/score";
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
  validateCase,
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
      await writeFile(join(root, "bad", "resume.pdf"), "");
      await writeFile(join(root, "bad", "gold.json"), "{}");
      await writeFile(
        join(root, "bad", "meta.json"),
        JSON.stringify({ id: "bad", split: "train" }),
      );
      const { cases, skipped } = await loadCases(root, "private");
      expect(cases).toEqual([]);
      expect(skipped).toEqual([
        {
          id: "bad",
          root: "private",
          reason: "invalid",
          error: 'meta.json: "split" must be dev or test',
        },
        { id: "d", root: "private", reason: "draft", error: null },
      ]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe("case validation", () => {
  const meta = { id: "c", split: "dev", source: "synthetic", licence: "x", attribution: "x" };

  it("accepts a valid case", () => {
    expect(validateCase("c", meta, { name: "A", experience: [{ title: "T" }] })).toBeNull();
  });

  it("names an unknown top-level gold key", () => {
    expect(validateCase("c", meta, { nmae: "A" })).toBe('gold.json: unknown key "nmae"');
  });

  it("names an unknown key inside an entry", () => {
    expect(validateCase("c", meta, { experience: [{ title: "T" }, { titel: "T" }] })).toBe(
      'gold.json: unknown key "experience[1].titel"',
    );
    expect(validateCase("c", meta, { links: [{ kind: "github", url: "x" }] })).toBe(
      'gold.json: unknown key "links[0].url"',
    );
  });

  it("names an unknown meta key", () => {
    expect(validateCase("c", { ...meta, licnse: "x" }, {})).toBe('meta.json: unknown key "licnse"');
  });

  it("skips and reports an invalid case instead of scoring it", async () => {
    const root = await mkdtemp(join(tmpdir(), "rl-eval-"));
    try {
      await mkdir(join(root, "c"));
      await writeFile(join(root, "c", "resume.pdf"), "");
      await writeFile(join(root, "c", "gold.json"), JSON.stringify({ projects: [{ tech: [] }] }));
      await writeFile(join(root, "c", "meta.json"), JSON.stringify(meta));
      const { cases, skipped } = await loadCases(root, "local");
      expect(cases).toEqual([]);
      expect(skipped).toEqual([
        {
          id: "c",
          root: "local",
          reason: "invalid",
          error: 'gold.json: unknown key "projects[0].tech"',
        },
      ]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe("--dev-only", () => {
  it("scores only dev cases and writes nothing", async () => {
    const tmp = await mkdtemp(join(tmpdir(), "rl-eval-"));
    try {
      const dirs = {
        corpus: CORPUS_DIR,
        local: join(tmp, "none"),
        private: join(tmp, "none2"),
        results: join(tmp, "results"),
      };
      const out = (await runEval(dirs, { devOnly: true })).join("\n");
      expect(out).toContain("corpus.dev:");
      expect(out).not.toContain("corpus.test");
      expect(out).toContain("dev only");
      expect(existsSync(dirs.results)).toBe(false);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });
});

describe("private cases", () => {
  it("never appear in the result files, only in the terminal summary", async () => {
    const tmp = await mkdtemp(join(tmpdir(), "rl-eval-"));
    const id = "zz-private-marker-7f3a";
    try {
      const dirs = {
        corpus: join(tmp, "corpus"),
        local: join(tmp, "local"),
        private: join(tmp, "private"),
        results: join(tmp, "results"),
      };
      const dir = join(dirs.private, id);
      await mkdir(dir, { recursive: true });
      await writeFile(
        join(dir, "resume.pdf"),
        await readFile(join(CORPUS_DIR, "links", "resume.pdf")),
      );
      // A wrong name and email force failing fields, so there is something that could leak.
      await writeFile(
        join(dir, "gold.json"),
        JSON.stringify({ name: "Zz Leak Probe", email: "zz.leak@probe.invalid", skills: [] }),
      );
      await writeFile(
        join(dir, "meta.json"),
        JSON.stringify({
          id,
          split: "dev",
          source: "real",
          licence: "none",
          attribution: "none",
          redistributable: false,
        }),
      );
      const out = (await runEval(dirs)).join("\n");
      expect(out).toContain("private.dev: 1 cases");
      expect(out).toContain(`fail private/${id} (dev): name, email`);
      const files = await readdir(dirs.results);
      expect(files.sort()).toEqual(["latest.json", "latest.md"]);
      for (const f of files) {
        const text = await readFile(join(dirs.results, f), "utf8");
        for (const leak of [id, "Zz Leak Probe", "zz.leak@probe.invalid", "private."]) {
          expect(text).not.toContain(leak);
        }
      }
      const json = JSON.parse(await readFile(join(dirs.results, "latest.json"), "utf8"));
      expect(Object.keys(json.groups)).toEqual([
        "corpus.dev",
        "corpus.test",
        "local.dev",
        "local.test",
      ]);
      expect(json.cases).toEqual([]);
      expect(json.skipped).toEqual([]);
    } finally {
      await rm(tmp, { recursive: true, force: true });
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
    const { cases, skipped } = await loadCases(CORPUS_DIR, "corpus");
    expect(skipped).toEqual([]);
    expect(cases.map((c) => c.meta.id).sort()).toEqual([
      "aligned",
      "centred_headings",
      "dense",
      "header_page",
      "links",
      "plain_entries",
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

  it("dev cases on disk score 1.0 except the failures listed in KNOWN_FAILURES.md", async () => {
    // eval/local-only/ is gitignored and absent in other clones: only cases present are compared,
    // and KNOWN_FAILURES.md lines for absent cases are ignored.
    const corpus = await loadCases(CORPUS_DIR, "corpus");
    const local = await loadCases(LOCAL_DIR, "local");
    expect(local.skipped).toEqual([]);
    expect(local.cases.every((c) => !c.meta.redistributable)).toBe(true);
    const dev = [...corpus.cases, ...local.cases].filter((c) => c.meta.split === "dev");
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
