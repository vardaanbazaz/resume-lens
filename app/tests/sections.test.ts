import { describe, expect, it } from "vitest";
import { buildLine } from "../src/core/layout";
import type { Line, Word } from "../src/core/models";
import {
  bodyTypography,
  classifyHeading,
  headingKind,
  normalizeHeading,
  splitSections,
} from "../src/core/sections";
import { parseFixture } from "./helpers";

function kinds(doc: { sections: { kind: string }[] }): string[] {
  return doc.sections.map((s) => s.kind);
}

describe("section splitting on fixtures", () => {
  it("single_column.pdf", async () => {
    const doc = await parseFixture("single_column.pdf");
    expect(kinds(doc)).toEqual([
      "header",
      "summary",
      "experience",
      "education",
      "skills",
      "projects",
      "certifications",
    ]);
    expect(doc.sections[0]?.text[0]).toBe("Jane Q. Example");
    // The footer page number is an artifact, not section content.
    expect(doc.sections.at(-1)?.text).toEqual(["Example Cloud Practitioner (fictional)"]);
  });

  it("two_column.pdf follows column reading order", async () => {
    const doc = await parseFixture("two_column.pdf");
    expect(kinds(doc)).toEqual(["header", "experience", "skills", "education"]);
    expect(doc.sections[1]?.text).toHaveLength(7);
  });

  it("table.pdf", async () => {
    const doc = await parseFixture("table.pdf");
    expect(kinds(doc)).toEqual(["header", "skills", "experience"]);
  });

  it("positional_gaps.pdf, including a letter-spaced heading", async () => {
    const doc = await parseFixture("positional_gaps.pdf");
    expect(kinds(doc)).toEqual(["header", "experience", "education", "skills"]);
    expect(doc.sections[1]?.title).toBe("WORK EXPERIENCE");
  });

  it("aligned.pdf", async () => {
    const doc = await parseFixture("aligned.pdf");
    expect(kinds(doc)).toEqual(["header", "experience", "education", "projects", "skills"]);
    expect(doc.sections.find((s) => s.kind === "projects")?.text).toHaveLength(6);
  });

  it("indexes point at the right lines", async () => {
    const doc = await parseFixture("aligned.pdf");
    for (const s of doc.sections) {
      s.lineIndexes.forEach((idx, i) => {
        expect(doc.lines[idx]?.text).toBe(s.text[i]);
      });
      if (s.headingLine !== null) expect(doc.lines[s.headingLine]?.text).toContain(s.title ?? "");
    }
  });

  it("blank.pdf has no sections and warns no_text only", async () => {
    const doc = await parseFixture("blank.pdf");
    expect(doc.sections).toEqual([]);
    expect(doc.warnings.map((w) => w.code)).toEqual(["no_text"]);
  });
});

// ---- unit tests on synthetic lines -------------------------------------------------------

function line(text: string, opts: { size?: number; bold?: boolean; gap?: number } = {}): Line {
  const size = opts.size ?? 10;
  const words: Word[] = [];
  let x = 50;
  for (const token of text.split(" ")) {
    if (token === "") {
      x += size; // double space: extra gap
      continue;
    }
    const w = Array.from(token).length * size * 0.5;
    words.push({
      text: token,
      x0: x,
      x1: x + w,
      top: 100,
      bottom: 100 + size,
      fontName: "Test",
      size,
      bold: opts.bold ?? false,
      italic: false,
      iconFont: false,
    });
    x += w + (opts.gap ?? size * 0.3);
  }
  return buildLine(words, 1, 0);
}

describe("heading rules (ported from the Python reference)", () => {
  it("normalises punctuation, ampersands and letter-spacing", () => {
    expect(normalizeHeading("Skills & Tools:")).toBe("skills and tools");
    expect(normalizeHeading("S K I L L S")).toBe("skills");
    expect(normalizeHeading("W O R K  E X P E R I E N C E")).toBe("work experience");
    expect(classifyHeading("Work Experience")).toBe("experience");
    expect(classifyHeading("Banana")).toBeNull();
  });

  it("falls back to the compact vocabulary when letter gaps are uniform", () => {
    expect(classifyHeading("W O R K E X P E R I E N C E")).toBe("experience");
  });

  it("recovers letter-spaced word breaks from geometry", () => {
    const body = line("Body text that is long enough to set the size");
    const heading = line("W O R K  E X P E R I E N C E", { bold: true, gap: 4 });
    const typo = bodyTypography([body, heading]);
    expect(headingKind(heading, typo)).toEqual(["experience", "WORK EXPERIENCE"]);
  });

  it("needs a typographic cue in styled documents", () => {
    const lines = [
      line("Name", { size: 18, bold: true }),
      line("tools"),
      line("Skills", { bold: true }),
    ];
    const typo = bodyTypography(lines);
    expect(headingKind(lines[1] as Line, typo)).toBeNull();
    expect(headingKind(lines[2] as Line, typo)?.[0]).toBe("skills");
    expect(headingKind(line("Skills:"), typo)?.[0]).toBe("skills");
    expect(headingKind(line("SKILLS"), typo)?.[0]).toBe("skills");
  });

  it("accepts vocabulary alone in unstyled documents", () => {
    const lines = [line("Some Person"), line("Education"), line("Example University")];
    expect(splitSections(lines).map((s) => s.kind)).toEqual(["header", "education"]);
  });

  it("turns unknown styled headings into 'other', but only after a known heading", () => {
    const lines = [
      line("JANE EXAMPLE", { size: 16, bold: true }),
      line("plain contact line"),
      line("EXPERIENCE", { bold: true }),
      line("did things"),
      line("VOLUNTEER WORK", { bold: true }),
      line("helped"),
    ];
    expect(splitSections(lines).map((s) => [s.kind, s.title])).toEqual([
      ["header", null],
      ["experience", "EXPERIENCE"],
      ["other", "VOLUNTEER WORK"],
    ]);
  });

  it("rejects long lines and lines with digits as unknown headings", () => {
    const lines = [line("Skills", { bold: true }), line("TOP 10 THINGS", { bold: true, size: 14 })];
    const typo = bodyTypography([...lines, line("body"), line("body"), line("body")]);
    expect(headingKind(lines[1] as Line, typo)).toBeNull();
    expect(
      headingKind(line("Experience with many different tools here", { bold: true }), typo),
    ).toBeNull();
  });
});
