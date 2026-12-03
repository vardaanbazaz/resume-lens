import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { REPO_ROOT } from "../eval/corpus";
import { runEval } from "../eval/score";

const PY = join(REPO_ROOT, "reference", "python", ".venv", "bin", "python");
const GEN = join(REPO_ROOT, "tools", "gen_resumes.py");
const haveGen = existsSync(PY);

const run = (...args: string[]): string => execFileSync(PY, [GEN, ...args], { encoding: "utf8" });

type Fam = Record<string, Record<string, string>>;
const STRUCTURAL = ["columns", "heading", "rule", "entry", "name"];

async function readAll(dir: string, file: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const id of (await readdir(dir)).sort())
    out[id] = await readFile(join(dir, id, file), "utf8");
  return out;
}

describe.skipIf(!haveGen)("generated corpus", () => {
  it("split: whole families, 3 test families, each differs structurally from every dev family", () => {
    const fams = JSON.parse(run("--families-json")) as Fam;
    const dev = Object.entries(fams).filter(([, f]) => f.split === "dev");
    const test = Object.entries(fams).filter(([, f]) => f.split === "test");
    expect(test).toHaveLength(3);
    expect(Object.keys(fams).length).toBeGreaterThanOrEqual(8);
    for (const [, t] of test) {
      for (const [, d] of dev) {
        expect(STRUCTURAL.some((k) => t[k] !== d[k])).toBe(true);
      }
    }
    // The committed split file names every family on the side the generator uses.
    return readFile(join(REPO_ROOT, "eval", "generated_split.md"), "utf8").then((md) => {
      for (const [name, f] of Object.entries(fams)) {
        expect(md).toMatch(new RegExp(`\\| ${name} \\| ${f.split} \\|`));
      }
    });
  });

  it("no family appears in both splits, and meta follows the family table", async () => {
    const tmp = await mkdtemp(join(tmpdir(), "rl-gen-"));
    try {
      run("--seed", "3", "--per-family", "2", "--out", tmp);
      const fams = JSON.parse(run("--families-json")) as Fam;
      const metas = await readAll(tmp, "meta.json");
      const splitOf = new Map<string, Set<string>>();
      for (const m of Object.values(metas)) {
        const j = JSON.parse(m) as { family: string; split: string; axes: object };
        expect(j.split).toBe(fams[j.family]?.split);
        expect(Object.keys(j.axes).length).toBeGreaterThan(10);
        splitOf.set(j.family, (splitOf.get(j.family) ?? new Set()).add(j.split));
      }
      for (const s of splitOf.values()) expect(s.size).toBe(1);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  });

  it("is deterministic: same seed gives the same gold, meta and PDF bytes", async () => {
    const a = await mkdtemp(join(tmpdir(), "rl-gen-"));
    const b = await mkdtemp(join(tmpdir(), "rl-gen-"));
    const c = await mkdtemp(join(tmpdir(), "rl-gen-"));
    try {
      run("--seed", "7", "--per-family", "2", "--out", a);
      run("--seed", "7", "--per-family", "2", "--out", b);
      run("--seed", "8", "--per-family", "2", "--out", c);
      for (const f of ["gold.json", "meta.json", "resume.pdf"]) {
        expect(await readAll(a, f)).toEqual(await readAll(b, f));
      }
      expect(await readAll(a, "gold.json")).not.toEqual(await readAll(c, "gold.json"));
    } finally {
      for (const d of [a, b, c]) await rm(d, { recursive: true, force: true });
    }
  });

  it("--dev-only scores gen.dev with a per-axis breakdown and never mentions gen.test", async () => {
    const tmp = await mkdtemp(join(tmpdir(), "rl-gen-"));
    try {
      run("--seed", "5", "--per-family", "1", "--out", join(tmp, "g"));
      const out = (
        await runEval(
          {
            corpus: join(tmp, "none"),
            local: join(tmp, "none"),
            generated: join(tmp, "g"),
            private: join(tmp, "none"),
            results: join(tmp, "results"),
          },
          { devOnly: true },
        )
      ).join("\n");
      expect(out).toContain("gen.dev: 5 cases");
      expect(out).toContain("per-axis breakdown");
      expect(out).toContain("heading_style=small_caps");
      expect(out).not.toContain("gen.test");
      expect(existsSync(join(tmp, "results"))).toBe(false);
    } finally {
      await rm(tmp, { recursive: true, force: true });
    }
  }, 120000);
});
