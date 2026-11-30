/**
 * Pure scoring functions for the evaluation corpus (no file or network access).
 *
 * Gold semantics: an omitted key is not scored; an explicit null or [] means the parser output
 * must be empty. The same rule applies to the keys of each experience / project / education
 * entry.
 */

import type { ParsedDocument, ResumeFields } from "../src/core/models";

export interface GoldExperience {
  title?: string | null;
  organization?: string | null;
  start?: string | null;
  end?: string | null;
  bulletCount?: number;
}

export interface GoldProject {
  title?: string | null;
  technologies?: string[];
  bulletCount?: number;
}

export interface GoldEducation {
  institution?: string | null;
  degree?: string | null;
  field?: string | null;
  start?: string | null;
  end?: string | null;
}

export interface Gold {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  links?: { kind: string }[];
  skills?: string[];
  experience?: GoldExperience[];
  projects?: GoldProject[];
  education?: GoldEducation[];
  sectionKinds?: string[];
}

export interface Meta {
  id: string;
  split: "dev" | "test";
  source: "synthetic" | "overleaf" | "word" | "gdocs" | "canva" | "real";
  generator?: string;
  template?: string;
  licence: string;
  attribution: string;
  redistributable: boolean;
  notes?: string;
  draft?: boolean;
}

/** One scored observation: `value` is 1 for a pass, 0 for a fail, or an F1 in between. */
export interface Observation {
  /** Aggregation key, e.g. "experience.title". */
  metric: string;
  /** Where it was scored, e.g. "experience[1].title". Field names only, never content. */
  field: string;
  value: number;
}

export interface CountError {
  section: "experience" | "projects" | "education";
  gold: number;
  predicted: number;
}

export interface CaseScore {
  observations: Observation[];
  countErrors: CountError[];
}

/** Case-fold, collapse whitespace, strip trailing punctuation. */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.,;:!?]+$/, "")
    .trim();
}

/** Digits only, with a leading "+" when the number has one. */
export function normalizePhone(s: string): string {
  const t = s.trim();
  return (t.startsWith("+") ? "+" : "") + t.replace(/\D/g, "");
}

/** F1 of two sets after normalisation. Both empty is 1; exactly one empty is 0. */
export function setF1(gold: readonly string[], predicted: readonly string[]): number {
  const g = new Set(gold.map(normalizeText));
  const p = new Set(predicted.map(normalizeText));
  if (g.size === 0 && p.size === 0) return 1;
  if (g.size === 0 || p.size === 0) return 0;
  let hit = 0;
  for (const x of p) if (g.has(x)) hit++;
  if (hit === 0) return 0;
  const precision = hit / p.size;
  const recall = hit / g.size;
  return (2 * precision * recall) / (precision + recall);
}

function exact(gold: string | null, predicted: string | null, norm = normalizeText): number {
  if (gold === null || predicted === null) return gold === predicted ? 1 : 0;
  return norm(gold) === norm(predicted) ? 1 : 0;
}

type FieldScorer<G, P> = (gold: G, predicted: P) => number;

/**
 * Match entries by order. When the counts agree, each field present in a gold entry is scored
 * against the entry at the same index. When they differ, every gold field fails and the count
 * error is reported.
 */
export function matchEntries<G extends object, P>(
  section: CountError["section"],
  gold: readonly G[],
  predicted: readonly P[],
  scorers: { [K in keyof G]-?: FieldScorer<NonNullable<G[K]> | null, P> },
  out: CaseScore,
): void {
  const countOk = gold.length === predicted.length;
  out.observations.push({
    metric: `${section}.count`,
    field: `${section}.count`,
    value: countOk ? 1 : 0,
  });
  if (!countOk) {
    out.countErrors.push({ section, gold: gold.length, predicted: predicted.length });
  }
  gold.forEach((entry, i) => {
    for (const key of Object.keys(entry) as (keyof G & string)[]) {
      const g = entry[key];
      if (g === undefined) continue;
      const p = predicted[i];
      const value =
        countOk && p !== undefined ? scorers[key](g as NonNullable<G[typeof key]> | null, p) : 0;
      out.observations.push({
        metric: `${section}.${key}`,
        field: `${section}[${i}].${key}`,
        value,
      });
    }
  });
}

type Pred<T> = T extends readonly (infer U)[] ? U : never;
type Exp = Pred<ResumeFields["experience"]>;
type Proj = Pred<ResumeFields["projects"]>;
type Edu = Pred<ResumeFields["education"]>;

const s = (g: string | null, p: string | null): number => exact(g, p);

/** Score one parsed document against its gold labels. */
export function scoreCase(gold: Gold, doc: Pick<ParsedDocument, "resume" | "sections">): CaseScore {
  const out: CaseScore = { observations: [], countErrors: [] };
  const r = doc.resume;
  const add = (metric: string, value: number): void => {
    out.observations.push({ metric, field: metric, value });
  };
  if (gold.name !== undefined) add("name", exact(gold.name, r.name));
  if (gold.email !== undefined) add("email", exact(gold.email, r.contact.email));
  if (gold.phone !== undefined) add("phone", exact(gold.phone, r.contact.phone, normalizePhone));
  if (gold.links !== undefined) {
    add(
      "links.kinds",
      setF1(
        gold.links.map((l) => l.kind),
        r.contact.links.map((l) => l.kind),
      ),
    );
  }
  if (gold.skills !== undefined) add("skills", setF1(gold.skills, r.skills.all));
  if (gold.sectionKinds !== undefined) {
    // The parser's untitled "header" section is not a resume section; it is never scored.
    const kinds = doc.sections.map((x) => x.kind).filter((k) => k !== "header");
    add("sectionKinds", setF1(gold.sectionKinds, kinds));
  }
  if (gold.experience !== undefined) {
    matchEntries<GoldExperience, Exp>(
      "experience",
      gold.experience,
      r.experience,
      {
        title: (g, p) => s(g, p.title),
        organization: (g, p) => s(g, p.organization),
        start: (g, p) => s(g, p.start),
        end: (g, p) => s(g, p.end),
        bulletCount: (g, p) => (g === p.bullets.length ? 1 : 0),
      },
      out,
    );
  }
  if (gold.projects !== undefined) {
    matchEntries<GoldProject, Proj>(
      "projects",
      gold.projects,
      r.projects,
      {
        title: (g, p) => s(g, p.title),
        technologies: (g, p) => setF1(g ?? [], p.technologies),
        bulletCount: (g, p) => (g === p.bullets.length ? 1 : 0),
      },
      out,
    );
  }
  if (gold.education !== undefined) {
    matchEntries<GoldEducation, Edu>(
      "education",
      gold.education,
      r.education,
      {
        institution: (g, p) => s(g, p.institution),
        degree: (g, p) => s(g, p.degree),
        field: (g, p) => s(g, p.field),
        start: (g, p) => s(g, p.start),
        end: (g, p) => s(g, p.end),
      },
      out,
    );
  }
  return out;
}

/** Field names that scored below 1. */
export function failures(score: CaseScore): string[] {
  return score.observations.filter((o) => o.value < 1).map((o) => o.field);
}

export interface MetricSummary {
  score: number;
  n: number;
}

/** Mean value per metric over every observation of the given cases. */
export function aggregate(scores: readonly CaseScore[]): Record<string, MetricSummary> {
  const acc = new Map<string, { sum: number; n: number }>();
  for (const c of scores) {
    for (const o of c.observations) {
      const a = acc.get(o.metric) ?? { sum: 0, n: 0 };
      a.sum += o.value;
      a.n += 1;
      acc.set(o.metric, a);
    }
  }
  const out: Record<string, MetricSummary> = {};
  for (const [k, { sum, n }] of acc) out[k] = { score: sum / n, n };
  return out;
}

/** A DRAFT gold label built from parser output. It must be corrected by hand before use. */
export function draftGold(doc: Pick<ParsedDocument, "resume" | "sections">): Gold {
  const r = doc.resume;
  return {
    name: r.name,
    email: r.contact.email,
    phone: r.contact.phone,
    links: r.contact.links.map((l) => ({ kind: l.kind })),
    skills: [...r.skills.all],
    experience: r.experience.map((e) => ({
      title: e.title,
      organization: e.organization,
      start: e.start,
      end: e.end,
      bulletCount: e.bullets.length,
    })),
    projects: r.projects.map((p) => ({
      title: p.title,
      technologies: [...p.technologies],
      bulletCount: p.bullets.length,
    })),
    education: r.education.map((e) => ({
      institution: e.institution,
      degree: e.degree,
      field: e.field,
      start: e.start,
      end: e.end,
    })),
    sectionKinds: [...new Set(doc.sections.map((x) => x.kind).filter((k) => k !== "header"))],
  };
}
