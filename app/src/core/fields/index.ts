/**
 * Field extraction: reading-ordered lines + sections + link annotations -> ResumeFields.
 * Pure functions; nothing here logs, stores or fetches anything.
 */

import type {
  Line,
  LinkAnnotation,
  ResumeFields,
  Section,
  SectionKind,
  WarningCode,
} from "../models";
import { extractContact } from "./contact";
import { extractEducation } from "./education";
import { extractExperience } from "./experience";
import { extractList, extractSummary } from "./lists";
import { extractName } from "./name";
import { extractProjects } from "./projects";
import { extractSkills } from "./skills";

export interface FieldsInput {
  lines: Line[];
  sections: Section[];
  links: LinkAnnotation[];
  /** Height of page 1 in points (the name is looked for in its top quarter). */
  firstPageHeight: number;
}

export interface FieldsResult {
  resume: ResumeFields;
  /** Codes only; parse.ts attaches the fixed messages. */
  warnings: WarningCode[];
}

function linesOf(input: FieldsInput, kind: SectionKind): Line[] {
  return input.sections
    .filter((s) => s.kind === kind)
    .flatMap((s) => s.lineIndexes.map((i) => input.lines[i]))
    .filter((l): l is Line => l !== undefined);
}

/** Sections that hold contact details ("Contact", "Links", "Social"), read like the header. */
const CONTACT_TITLE_RE = /^(?:contact|links|social|profiles?|connect|find me)\b/i;

export function extractResume(input: FieldsInput): FieldsResult {
  const contactSections = input.sections.filter(
    (s) => s.kind === "other" && s.title !== null && CONTACT_TITLE_RE.test(s.title),
  );
  const headerLines = [
    ...linesOf(input, "header"),
    ...contactSections
      .flatMap((s) => s.lineIndexes.map((i) => input.lines[i]))
      .filter((l): l is Line => l !== undefined),
  ];
  const experienceLines = linesOf(input, "experience");
  const summaryLines = linesOf(input, "summary");
  const resume: ResumeFields = {
    name: extractName(input.lines, input.firstPageHeight),
    contact: extractContact(headerLines, input.lines, input.links),
    summary: summaryLines.length ? extractSummary(summaryLines) : null,
    skills: extractSkills(linesOf(input, "skills")),
    experience: extractExperience(experienceLines),
    projects: extractProjects(linesOf(input, "projects")),
    education: extractEducation(linesOf(input, "education")),
    publications: extractList(linesOf(input, "publications")),
    certifications: extractList(linesOf(input, "certifications")),
  };
  const warnings: WarningCode[] = [];
  if (resume.name === null) warnings.push("no_name");
  const c = resume.contact;
  if (c.email === null && c.phone === null && c.links.length === 0) warnings.push("no_contact");
  if (!input.sections.some((s) => s.kind === "experience")) warnings.push("no_experience_section");
  if (resume.experience.some((e) => e.ambiguous)) warnings.push("experience_header_ambiguous");
  return { resume, warnings };
}
