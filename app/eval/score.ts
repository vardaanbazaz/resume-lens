/**
 * `npm run eval`: scores the parser against eval/corpus/ (and eval/private/ when present).
 * Writes eval/results/latest.json and eval/results/latest.md and prints a short summary.
 *
 * Privacy: private cases appear in the result files only as aggregate numbers. The terminal
 * shows a private case only as its id with failing field names, never resume content.
 * pdf.js prints its own warnings with console.log, so console.log is pointed at stderr first.
 */

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PARSER_VERSION } from "../src/core/models";
import {
  CORPUS_DIR,
  type EvaluatedCase,
  evaluateCase,
  loadCases,
  PRIVATE_DIR,
  RESULTS_DIR,
} from "./corpus";
import { aggregate, failures, type MetricSummary } from "./scoring";

console.log = (...args: unknown[]) => console.error(...args);

const CAVEAT =
  "The corpus is small and synthetic; these numbers describe these cases only and are not a " +
  "claim about how the parser generalises to real resumes.";

const GROUPS = ["dev", "test", "private"] as const;
type Group = (typeof GROUPS)[number];

const groupOf = (c: EvaluatedCase): Group => (c.private ? "private" : c.split);

function fmt(m: MetricSummary | undefined): string {
  return m ? `${m.score.toFixed(3)} (n=${m.n})` : "–";
}

async function main(): Promise<number> {
  const pub = await loadCases(CORPUS_DIR, false);
  const priv = await loadCases(PRIVATE_DIR, true);
  const evaluated: EvaluatedCase[] = [];
  for (const c of [...pub.cases, ...priv.cases]) evaluated.push(await evaluateCase(c));

  const byGroup = Object.fromEntries(
    GROUPS.map((g) => [g, evaluated.filter((c) => groupOf(c) === g)]),
  ) as Record<Group, EvaluatedCase[]>;
  const metrics = Object.fromEntries(
    GROUPS.map((g) => [g, aggregate(byGroup[g].map((c) => c.score))]),
  ) as Record<Group, Record<string, MetricSummary>>;
  const metricNames = [...new Set(GROUPS.flatMap((g) => Object.keys(metrics[g])))];
  const publicCases = evaluated.filter((c) => !c.private);
  const skipped = [...pub.skipped, ...priv.skipped];

  const json = {
    parserVersion: PARSER_VERSION,
    note: CAVEAT,
    groups: Object.fromEntries(
      GROUPS.map((g) => [g, { cases: byGroup[g].length, metrics: metrics[g] }]),
    ),
    cases: publicCases.map((c) => ({
      id: c.id,
      split: c.split,
      error: c.error,
      failures: failures(c.score),
      countErrors: c.score.countErrors,
      warnings: c.warnings,
    })),
    skipped: {
      draft: skipped.filter((s) => s.reason === "draft").length,
      invalid: skipped.filter((s) => s.reason === "invalid").length,
    },
  };

  const md: string[] = [
    "# Evaluation results",
    "",
    `Parser version \`${PARSER_VERSION}\`. Cases: dev ${byGroup.dev.length}, test ${byGroup.test.length}, private ${byGroup.private.length}.`,
    "",
    `> ${CAVEAT}`,
    "",
    "Scores are means over the n scored observations: 1/0 for exact fields and counts, set F1 for",
    "link kinds, skills, section kinds and project technologies.",
    "",
    "| metric | dev | test | private |",
    "|---|---|---|---|",
    ...metricNames.map(
      (m) =>
        `| ${m} | ${fmt(metrics.dev[m])} | ${fmt(metrics.test[m])} | ${fmt(metrics.private[m])} |`,
    ),
    "",
    "## Failures per case (field names only)",
    "",
  ];
  for (const c of publicCases) {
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
      `- \`${c.id}\` (${c.split}): ${parts.length ? parts.join("; ") : "all scored fields pass"}`,
    );
    md.push(
      `  - warnings: ${c.warnings.length ? c.warnings.map((w) => `\`${w}\``).join(", ") : "none"}`,
    );
  }
  if (json.skipped.draft || json.skipped.invalid) {
    md.push("", `Skipped: ${json.skipped.draft} draft, ${json.skipped.invalid} invalid.`);
  }

  await mkdir(RESULTS_DIR, { recursive: true });
  await writeFile(join(RESULTS_DIR, "latest.json"), `${JSON.stringify(json, null, 2)}\n`);
  await writeFile(join(RESULTS_DIR, "latest.md"), `${md.join("\n")}\n`);

  const out: string[] = [];
  for (const g of GROUPS) {
    if (!byGroup[g].length) continue;
    const below = Object.entries(metrics[g]).filter(([, m]) => m.score < 1);
    out.push(
      `${g}: ${byGroup[g].length} cases, ${Object.keys(metrics[g]).length} metrics, ${below.length} below 1.0`,
    );
    for (const [k, m] of below) out.push(`  ${k}: ${fmt(m)}`);
  }
  // Terminal only: private cases by id and failing field names, never content.
  for (const c of evaluated) {
    const f = failures(c.score);
    const id = c.private ? `private/${c.id}` : c.id;
    if (f.length || c.error) out.push(`fail ${id} (${c.split}): ${c.error ?? f.join(", ")}`);
  }
  for (const s of skipped) {
    const where = s.private ? "private" : "corpus";
    out.push(
      s.reason === "draft"
        ? `skipped draft ${where}/${s.id}: hand-check gold.json, then remove "draft" from meta.json`
        : `skipped invalid ${where}/${s.id}: needs resume.pdf, gold.json and meta.json with matching id and split dev|test`,
    );
  }
  out.push(CAVEAT, "wrote eval/results/latest.json and eval/results/latest.md");
  process.stdout.write(`${out.join("\n")}\n`);
  return 0;
}

process.exitCode = await main();
