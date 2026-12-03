/**
 * `npm run eval` (`-- --dev-only` scores dev cases only and writes nothing): scores the parser against eval/corpus/ (committed), eval/local-only/ and
 * eval/private/ (both gitignored, scored when present). Writes eval/results/latest.json and
 * eval/results/latest.md and prints a short summary.
 *
 * Privacy: private cases never reach eval/results/, not even as aggregates. Their aggregates and
 * failing field names are printed to the terminal only, never resume content. pdf.js prints its
 * own warnings with console.log, so console.log is pointed at stderr when run as a script.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PARSER_VERSION } from "../src/core/models";
import { type AxisRow, axisBreakdown, axisTable } from "./axes";
import {
  CORPUS_DIR,
  type EvaluatedCase,
  evaluateCase,
  GENERATED_DIR,
  LOCAL_DIR,
  type LoadedCase,
  loadCases,
  PRIVATE_DIR,
  RESULTS_DIR,
  type Root,
} from "./corpus";
import { aggregate, failures, type MetricSummary } from "./scoring";

const CAVEAT =
  "The corpus is small and synthetic or placeholder-only; these numbers describe these cases " +
  "only and are not a claim about how the parser generalises to real resumes.";

/** Columns written to eval/results/. Private cases are deliberately not among them. */
const COLUMNS = [
  { key: "corpus.dev", root: "corpus", split: "dev" },
  { key: "corpus.test", root: "corpus", split: "test" },
  { key: "local.dev", root: "local", split: "dev" },
  { key: "local.test", root: "local", split: "test" },
  { key: "gen.dev", root: "generated", split: "dev" },
  { key: "gen.test", root: "generated", split: "test" },
] as const;

/** Terminal/result label of a root: generated cases are reported as "gen". */
const label = (root: Root): string => (root === "generated" ? "gen" : root);

export interface EvalDirs {
  corpus: string;
  local: string;
  /** eval/generated (tools/gen_resumes.py); optional, absent in a fresh clone. */
  generated?: string;
  private: string;
  results: string;
}

function fmt(m: MetricSummary | undefined): string {
  return m ? `${m.score.toFixed(3)} (n=${m.n})` : "–";
}

/**
 * `--dev-only`: score only dev cases (corpus, local, private), print their metrics and failing
 * field names, and write nothing. Test cases are never parsed, so no test numbers can leak.
 */
async function devOnlySummary(cases: LoadedCase[]): Promise<string[]> {
  const out: string[] = [];
  const evaluated: EvaluatedCase[] = [];
  for (const c of cases.filter((x) => x.meta.split === "dev"))
    evaluated.push(await evaluateCase(c));
  for (const root of ["corpus", "local", "generated", "private"] as const) {
    const group = evaluated.filter((c) => c.root === root);
    if (!group.length) continue;
    const metrics = aggregate(group.map((c) => c.score));
    const below = Object.entries(metrics).filter(([, m]) => m.score < 1);
    out.push(
      `${label(root)}.dev: ${group.length} cases, ${Object.keys(metrics).length} metrics, ${below.length} below 1.0`,
    );
    for (const [k, m] of below) out.push(`  ${k}: ${fmt(m)}`);
  }
  // Generated cases are not listed per line (60+ cases); their view is the per-axis breakdown.
  for (const c of evaluated.filter((x) => x.root !== "generated")) {
    const f = failures(c.score);
    if (f.length || c.error) out.push(`fail ${c.root}/${c.id}: ${c.error ?? f.join(", ")}`);
  }
  const axes = axisBreakdown(evaluated.filter((c) => c.root === "generated"));
  if (axes.length)
    out.push("", "gen.dev per-axis breakdown (score (n observations)):", ...axisTable(axes), "");
  out.push("dev only: test cases not scored, nothing written to eval/results/");
  return out;
}

/** Score every case, write the public result files and return the terminal summary lines. */
export async function runEval(dirs: EvalDirs, opts: { devOnly?: boolean } = {}): Promise<string[]> {
  const loaded = [
    await loadCases(dirs.corpus, "corpus"),
    await loadCases(dirs.local, "local"),
    await loadCases(dirs.generated ?? "", "generated"),
    await loadCases(dirs.private, "private"),
  ];
  const skipped = loaded.flatMap((l) => l.skipped);
  if (opts.devOnly) return devOnlySummary(loaded.flatMap((l) => l.cases));
  const evaluated: EvaluatedCase[] = [];
  for (const c of loaded.flatMap((l) => l.cases)) evaluated.push(await evaluateCase(c));

  const publicCases = evaluated.filter((c) => c.root !== "private");
  const privateCases = evaluated.filter((c) => c.root === "private");
  const inColumn = (root: Root, split: string) =>
    publicCases.filter((c) => c.root === root && c.split === split);
  const cols = COLUMNS.filter(
    (col) => col.root !== "generated" || publicCases.some((c) => c.root === "generated"),
  ).map((col) => {
    const cases = inColumn(col.root, col.split);
    return { ...col, cases, metrics: aggregate(cases.map((c) => c.score)) };
  });
  // Generated cases are reported in aggregate only: no per-case lines, and no test-split detail.
  const listed = publicCases.filter((c) => c.root !== "generated");
  const genAxes: AxisRow[] = axisBreakdown(
    publicCases.filter((c) => c.root === "generated" && c.split === "dev"),
  );
  const metricNames = [...new Set(cols.flatMap((c) => Object.keys(c.metrics)))];
  const publicSkipped = skipped.filter((s) => s.root !== "private");

  const json = {
    parserVersion: PARSER_VERSION,
    note: CAVEAT,
    groups: Object.fromEntries(
      cols.map((c) => [c.key, { cases: c.cases.length, metrics: c.metrics }]),
    ),
    genDevAxes: genAxes,
    cases: listed.map((c) => ({
      id: c.id,
      root: c.root,
      split: c.split,
      error: c.error,
      failures: failures(c.score),
      countErrors: c.score.countErrors,
      warnings: c.warnings,
    })),
    skipped: publicSkipped.map((s) => ({
      id: s.id,
      root: s.root,
      reason: s.reason,
      error: s.error,
    })),
  };

  const md: string[] = [
    "# Evaluation results",
    "",
    `Parser version \`${PARSER_VERSION}\`. Cases: ${cols.map((c) => `${c.key} ${c.cases.length}`).join(", ")}.`,
    "",
    `> ${CAVEAT}`,
    "",
    "`corpus` is the committed synthetic corpus; `local` is the gitignored eval/local-only/",
    "template corpus (see eval/LOCAL_CORPUS.md), absent in other clones. Private cases are never",
    "reported here.",
    "",
    "Scores are means over the n scored observations: 1/0 for exact fields and counts, set F1 for",
    "link kinds, skills, section kinds and project technologies.",
    "",
    `| metric | ${cols.map((c) => c.key).join(" | ")} |`,
    `|---|${cols.map(() => "---").join("|")}|`,
    ...metricNames.map((m) => `| ${m} | ${cols.map((c) => fmt(c.metrics[m])).join(" | ")} |`),
    "",
    "## Failures per case (field names only)",
    "",
  ];
  for (const c of listed) {
    const f = failures(c.score);
    const counts = c.score.countErrors.map(
      (e) => `${e.section} count gold ${e.gold}, got ${e.predicted}`,
    );
    const parts = [
      ...(c.error ? [`parse error \`${c.error}\``] : []),
      ...(f.length ? [f.map((x) => `\`${x}\``).join(", ")] : []),
      ...counts,
    ];
    md.push(
      `- \`${c.id}\` (${c.root}, ${c.split}): ${parts.length ? parts.join("; ") : "all scored fields pass"}`,
    );
    md.push(
      `  - warnings: ${c.warnings.length ? c.warnings.map((w) => `\`${w}\``).join(", ") : "none"}`,
    );
  }
  if (genAxes.length) {
    md.push(
      "",
      "## gen.dev per-axis breakdown",
      "",
      "Generated dev cases only (tools/gen_resumes.py). Each cell is the mean score (n scored",
      "observations) over the cases with that axis value. `gen.test` is reported only in the",
      "table above, never broken down.",
      "",
      ...axisTable(genAxes),
    );
  }
  if (publicSkipped.length) {
    md.push("", "## Skipped", "");
    for (const s of publicSkipped) md.push(`- \`${s.id}\` (${s.root}): ${s.error ?? "draft"}`);
  }

  await mkdir(dirs.results, { recursive: true });
  await writeFile(join(dirs.results, "latest.json"), `${JSON.stringify(json, null, 2)}\n`);
  await writeFile(join(dirs.results, "latest.md"), `${md.join("\n")}\n`);

  const out: string[] = [];
  const summarise = (label: string, cases: EvaluatedCase[]): void => {
    if (!cases.length) return;
    const metrics = aggregate(cases.map((c) => c.score));
    const below = Object.entries(metrics).filter(([, m]) => m.score < 1);
    out.push(
      `${label}: ${cases.length} cases, ${Object.keys(metrics).length} metrics, ${below.length} below 1.0`,
    );
    for (const [k, m] of below) out.push(`  ${k}: ${fmt(m)}`);
  };
  for (const c of cols) summarise(c.key, c.cases);
  // Terminal only: private aggregates, never written to eval/results/.
  summarise(
    "private.dev",
    privateCases.filter((c) => c.split === "dev"),
  );
  summarise(
    "private.test",
    privateCases.filter((c) => c.split === "test"),
  );
  // Case ids and failing field names only, never content.
  for (const c of evaluated.filter((x) => x.root !== "generated")) {
    const f = failures(c.score);
    if (f.length || c.error) {
      out.push(`fail ${c.root}/${c.id} (${c.split}): ${c.error ?? f.join(", ")}`);
    }
  }
  for (const s of skipped) {
    out.push(
      s.reason === "draft"
        ? `skipped draft ${s.root}/${s.id}: hand-check gold.json, then remove "draft" from meta.json`
        : `skipped invalid ${s.root}/${s.id}: ${s.error}`,
    );
  }
  out.push(CAVEAT, "wrote eval/results/latest.json and eval/results/latest.md");
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  console.log = (...args: unknown[]) => console.error(...args);
  const out = await runEval(
    {
      corpus: CORPUS_DIR,
      local: LOCAL_DIR,
      generated: GENERATED_DIR,
      private: PRIVATE_DIR,
      results: RESULTS_DIR,
    },
    { devOnly: process.argv.includes("--dev-only") },
  );
  process.stdout.write(`${out.join("\n")}\n`);
}
