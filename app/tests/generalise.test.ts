/**
 * Phase 4 regression tests: each rule added to make the parser generalise has a case here that
 * uses only synthetic fixtures (tools/make_fixtures.py), never the local template PDFs.
 */

import { describe, expect, it } from "vitest";
import { findPhone } from "../src/core/fields/contact";
import { parseAnyDate, parseDateRange } from "../src/core/fields/dates";
import { extractName, stripCredentials } from "../src/core/fields/name";
import { splitSkillItems } from "../src/core/fields/skills";
import { buildLine } from "../src/core/layout";
import type { PageLayout, Word } from "../src/core/models";
import { buildWarnings } from "../src/core/parse";
import { classifyHeading, isRuleLine, splitSections } from "../src/core/sections";
import { splitEmoji } from "../src/core/words";
import { parseFixture, synthLine } from "./helpers";

const kindsOf = (doc: { sections: { kind: string }[] }): string[] =>
  doc.sections.map((s) => s.kind);

describe("heading vocabulary (normalised, singular/plural, qualifiers, compounds)", () => {
  it.each([
    ["Work Experience", "experience"],
    ["Recent Work Experience", "experience"],
    ["Professional Experience", "experience"],
    ["Employment History", "experience"],
    ["Job Related Training", "certifications"],
    ["Project Summary", "projects"],
    ["Extracurricular", "activities"],
    ["Extracurriculars", "activities"],
    ["EXTRACURRICULAR ACTIVITIES", "activities"],
    ["Coursework / Skills", "skills"],
    ["Technical Skills, Language Skills, and Interests", "skills"],
    ["Awards & Honors", "achievements"],
    ["Skill", "skills"],
    ["Certificate", "certifications"],
  ])("%s -> %s", (text, kind) => {
    expect(classifyHeading(text)).toBe(kind);
  });

  it("does not match ordinary text or a compound with too few known parts", () => {
    expect(classifyHeading("Banana")).toBeNull();
    expect(classifyHeading("Alpha / Beta / Gamma / Skills")).toBeNull();
    expect(classifyHeading("Additional Information")).toBeNull();
  });
});

describe("typographic headings", () => {
  it("finds centred, unbolded headings that are barely larger than the body", async () => {
    const doc = await parseFixture("centred_headings.pdf");
    expect(kindsOf(doc)).toEqual([
      "header",
      "skills",
      "projects",
      "experience",
      "skills",
      "activities",
    ]);
  });

  it("finds headings set off by rule lines and a heading at the top of page 2", async () => {
    const doc = await parseFixture("plain_entries.pdf");
    expect(kindsOf(doc)).toEqual([
      "header",
      "summary",
      "skills",
      "experience",
      "education",
      "certifications",
      "other",
    ]);
    // Rule lines belong to no section; the last body line before a rule is not a heading.
    expect(doc.sections.flatMap((s) => s.text).some((t) => isRuleLine(t))).toBe(false);
    expect(doc.sections[3]?.text.at(-1)).toBe("Maintained the general ledger");
  });

  it("does not report no_headings for a header-only page 1 followed by two columns", async () => {
    const doc = await parseFixture("header_page.pdf");
    expect(doc.warnings.map((w) => w.code)).not.toContain("no_headings");
    expect(kindsOf(doc)).toEqual([
      "header",
      "summary",
      "skills",
      "experience",
      "other",
      "education",
      "certifications",
    ]);
  });

  it("keeps body lines that sit under a rule or follow a gap from becoming headings", () => {
    const lines = [
      synthLine("Experience", { top: 100, bold: true }),
      synthLine("Built things for customers", { top: 115 }),
      synthLine("---", { top: 130 }),
      synthLine("Led a small team of engineers", { top: 145 }),
    ];
    expect(splitSections(lines).map((s) => s.kind)).toEqual(["experience"]);
  });
});

describe("entry boundaries without bold headers", () => {
  it("splits entries made of title, organisation + location and a date line", async () => {
    const doc = await parseFixture("plain_entries.pdf");
    expect(doc.resume.experience.map((e) => [e.title, e.organization, e.start, e.end])).toEqual([
      ["Senior Analyst", "Northwind Trading", "2024-01", "present"],
      ["Analyst", "Contoso Consulting", "2019-08", "2023-12"],
    ]);
    expect(doc.resume.experience.map((e) => e.bullets.length)).toEqual([3, 2]);
    expect(doc.resume.experience[0]?.location).toBe("Springfield, IL");
  });

  it("splits entries after wrapped bullets using the gap above the header", async () => {
    const doc = await parseFixture("header_page.pdf");
    expect(doc.resume.experience.map((e) => [e.title, e.organization, e.bullets.length])).toEqual([
      ["Product Designer", "Brightside Labs", 2],
      ["Junior Designer", "Pixel Works", 2],
    ]);
  });

  it("reads a table of one-line projects row by row", async () => {
    const doc = await parseFixture("centred_headings.pdf");
    expect(doc.resume.projects.map((p) => [p.title, p.technologies])).toEqual([
      ["AlphaTool", ["Python"]],
      ["BetaTool", ["Go"]],
      ["Design Project - Water Jet Vehicle", []],
    ]);
  });

  it("does not count 'Label: value' lines before the bullets as bullets", async () => {
    const doc = await parseFixture("centred_headings.pdf");
    const e = doc.resume.experience[0];
    expect(e?.bullets).toEqual(["Answered customer tickets", "Wrote support documentation"]);
    expect(e?.start).toBe("2022-09");
  });
});

describe("name", () => {
  it("ignores a contact block and credentials, and uses the first plausible line", async () => {
    const doc = await parseFixture("centred_headings.pdf");
    expect(doc.resume.name).toBe("Riley Example");
    const plain = await parseFixture("plain_entries.pdf");
    expect(plain.resume.name).toBe("Alex Sample");
  });

  it("strips post-nominal credentials only", () => {
    expect(stripCredentials("Jane Doe, CPA")).toBe("Jane Doe");
    expect(stripCredentials("Jane Doe, CPA, PMP")).toBe("Jane Doe");
    expect(stripCredentials("John Roe PhD")).toBe("John Roe");
    expect(stripCredentials("Doe, Jane")).toBe("Doe, Jane");
    expect(stripCredentials("Ma Li")).toBe("Ma Li");
  });

  it("drops leading symbol glyphs and never takes an email or URL line", () => {
    const lines = [
      synthLine("★ Jane Q Example", { top: 40, size: 20 }),
      synthLine("jane@example.com", { top: 70 }),
    ];
    expect(extractName(lines, 800)).toBe("Jane Q Example");
    const onlyContact = [synthLine("jane@example.com", { top: 40, size: 20 })];
    expect(extractName(onlyContact, 800)).toBeNull();
    const url = [synthLine("www.example.dev", { top: 40, size: 20 })];
    expect(extractName(url, 800)).toBeNull();
  });
});

describe("emoji", () => {
  const word = (text: string): Word => ({
    text,
    x0: 10,
    x1: 10 + text.length * 5,
    top: 0,
    bottom: 10,
    fontName: "Test",
    size: 10,
    bold: false,
    italic: false,
    iconFont: false,
  });

  it("splits emoji from glued text and flags them as icon glyphs", () => {
    const out = splitEmoji([
      word("📍"),
      word("🧑‍💼Professional"),
      word("✉️"),
      word("Plain"),
      word("✓"),
    ]);
    expect(out.map((w) => [w.text, w.iconFont])).toEqual([
      ["📍", true],
      ["🧑‍💼", true],
      ["Professional", false],
      ["✉️", true],
      ["Plain", false],
      ["✓", false], // a check mark used as a bullet is not an emoji
    ]);
  });

  it("keeps emoji out of Line.text and in Line.rawText", () => {
    const line = buildLine(splitEmoji([word("🎨"), word("Lucas"), word("Bennett")]), 1, 0);
    expect(line.text).toBe("Lucas Bennett");
    expect(line.rawText).toBe("🎨 Lucas Bennett");
  });

  it("raises emoji_glyphs with a fixed message", () => {
    const layout = {
      iconFont: { glyphCount: 0, fontNames: [] },
      emojiGlyphCount: 2,
    } as unknown as PageLayout;
    const page = { words: [word("x")], lines: [], layout } as never;
    const w = buildWarnings([page], []).find((x) => x.code === "emoji_glyphs");
    expect(w?.message).toBe("Emoji were found; an ATS may read them as stray characters.");
    const none = { ...layout, emojiGlyphCount: 0 } as unknown as PageLayout;
    expect(
      buildWarnings([{ words: [word("x")], lines: [], layout: none } as never], []).map(
        (x) => x.code,
      ),
    ).not.toContain("emoji_glyphs");
  });
});

describe("small extraction rules", () => {
  it("reads phone numbers written with middle dots", async () => {
    expect(findPhone("(555) · 010 · 0123")).toBe("5550100123");
    expect(findPhone("555 • 010 • 0123")).toBe("5550100123");
    expect((await parseFixture("plain_entries.pdf")).resume.contact.phone).toBe("5550100123");
  });

  it("never takes a rule line or a category label as a skill", async () => {
    expect(splitSkillItems("---")).toEqual([]);
    expect(splitSkillItems("Programming Languages")).toEqual([]);
    expect(splitSkillItems("Go, Rust")).toEqual(["Go", "Rust"]);
    const doc = await parseFixture("centred_headings.pdf");
    expect(doc.resume.skills.all).toEqual([
      "C",
      "Python",
      "Git",
      "SQL",
      "Copy editing",
      "Translating",
      "Go",
      "Rust",
      "English (native)",
      "French (fluent)",
    ]);
  });

  it("reads M/YYYY as year-month", () => {
    expect(parseAnyDate("8/2022")?.end).toBe("2022-08");
    expect(parseDateRange("9/2022 – Present")?.start).toBe("2022-09");
    expect(parseDateRange("6/2011 – 8/2011")?.end).toBe("2011-08");
  });

  it("does not cut an institution at ' at <city>' and drops a trailing ', City, ST'", async () => {
    const doc = await parseFixture("plain_entries.pdf");
    expect(doc.resume.education[0]?.institution).toBe("Example State University at Springfield");
    expect(doc.resume.education[0]).toMatchObject({
      degree: "B.S.",
      field: "Accounting",
      end: "2019",
    });
  });

  it("splits a project title at '|' or a style change, not at ' - '", async () => {
    const doc = await parseFixture("centred_headings.pdf");
    expect(doc.resume.projects[2]?.title).toBe("Design Project - Water Jet Vehicle");
    expect(doc.resume.projects[2]?.start).toBe("2015-04");
  });

  it("reads a LinkedIn profile path written without its domain", async () => {
    const doc = await parseFixture("header_page.pdf");
    expect(doc.resume.contact.links.map((l) => l.kind)).toEqual(["linkedin"]);
    expect(doc.resume.contact.phone).toBe("5550100144");
  });
});
