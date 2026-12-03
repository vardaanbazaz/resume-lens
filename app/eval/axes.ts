/**
 * Per-axis breakdown of the generated dev cases (gen.dev only): for every axis value, the mean
 * of the main metrics over the cases that have that value, with n = observations. Pure functions.
 */

import type { EvaluatedCase } from "./corpus";
import { aggregate } from "./scoring";

/** Metrics shown per axis value; "overall" is the mean over every scored observation. */
export const MAIN_METRICS = [
  "name",
  "sectionKinds",
  "experience.count",
  "experience.title",
  "experience.organization",
  "experience.start",
  "experience.bulletCount",
  "education.institution",
] as const;

export interface AxisRow {
  axis: string;
  value: string;
  cases: number;
  overall: { score: number; n: number };
  metrics: Record<string, { score: number; n: number } | undefined>;
}

export function axisBreakdown(cases: readonly EvaluatedCase[]): AxisRow[] {
  const groups = new Map<string, EvaluatedCase[]>();
  for (const c of cases) {
    for (const [axis, value] of Object.entries(c.axes ?? {})) {
      const key = `${axis}\u0000${value}`;
      groups.set(key, [...(groups.get(key) ?? []), c]);
    }
  }
  const rows: AxisRow[] = [];
  for (const [key, group] of groups) {
    const [axis = "", value = ""] = key.split("\u0000");
    const m = aggregate(group.map((c) => c.score));
    const obs = group.flatMap((c) => c.score.observations);
    const overall = {
      score: obs.length ? obs.reduce((a, o) => a + o.value, 0) / obs.length : 1,
      n: obs.length,
    };
    rows.push({
      axis,
      value,
      cases: group.length,
      overall,
      metrics: Object.fromEntries(MAIN_METRICS.map((k) => [k, m[k]])),
    });
  }
  return rows.sort((a, b) => a.axis.localeCompare(b.axis) || a.value.localeCompare(b.value));
}

const f = (m: { score: number; n: number } | undefined): string =>
  m ? `${m.score.toFixed(2)} (${m.n})` : "–";

/** Markdown table rows (header included). Cells read "score (n)". */
export function axisTable(rows: readonly AxisRow[]): string[] {
  return [
    `| axis=value | cases | overall | ${MAIN_METRICS.join(" | ")} |`,
    `|---|---|---|${MAIN_METRICS.map(() => "---").join("|")}|`,
    ...rows.map(
      (r) =>
        `| ${r.axis}=${r.value} | ${r.cases} | ${f(r.overall)} | ${MAIN_METRICS.map((k) => f(r.metrics[k])).join(" | ")} |`,
    ),
  ];
}
