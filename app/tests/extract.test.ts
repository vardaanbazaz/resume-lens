import { describe, expect, it } from "vitest";
import { findLine, lineTexts, parseFixture } from "./helpers";

describe("word spacing without space glyphs (positional_gaps.pdf)", () => {
  it("keeps every word boundary when the PDF draws no space glyphs", async () => {
    const doc = await parseFixture("positional_gaps.pdf");
    expect(lineTexts(doc)).toEqual(
      expect.arrayContaining([
        "Sam Placeholder",
        "sam.placeholder@example.com 555-0142 example.com/sam",
        "Backend Developer at Example Freight Company",
        "Designed a routing service for imaginary parcels across three regions",
        "Reduced nightly batch time from four hours to forty minutes",
        "Bachelor of Science in Computer Engineering",
        "Example Polytechnic University 2016 2020",
        "TypeScript Python PostgreSQL Docker",
      ]),
    );
  });

  it("joins a word split across fonts and separates mixed-font words", async () => {
    const doc = await parseFixture("positional_gaps.pdf");
    const line = findLine(doc, "JavaScript");
    expect(line.words.map((w) => w.text)).toEqual([
      "JavaScript",
      "and",
      "Rust",
      "daily",
      "by",
      "40%",
    ]);
    expect(line.words.find((w) => w.text === "and")?.italic).toBe(true);
  });

  it("raises no missing-spaces warning when spacing was recovered", async () => {
    const doc = await parseFixture("positional_gaps.pdf");
    expect(doc.warnings.map((w) => w.code)).not.toContain("missing_spaces_suspected");
  });
});

describe("two-column reading order (two_column.pdf)", () => {
  it("detects two columns and reads the left column before the right", async () => {
    const doc = await parseFixture("two_column.pdf");
    expect(doc.layout[0]?.columnCount).toBe(2);
    const texts = lineTexts(doc);
    const leftItems = texts.filter((t) => t.includes("left column"));
    expect(leftItems).toHaveLength(5);
    const lastLeft = Math.max(...leftItems.map((t) => texts.indexOf(t)));
    for (const right of ["SKILLS", "Kotlin, Rust, Terraform", "Bash, Make, Nix", "EDUCATION"]) {
      expect(texts.indexOf(right)).toBeGreaterThan(lastLeft);
    }
  });

  it("never mixes words from both columns on one line", async () => {
    const doc = await parseFixture("two_column.pdf");
    for (const line of doc.lines) {
      const hasLeft = line.text.includes("left column");
      const hasRight = /Kotlin|Kafka|Kubernetes|Bash|Example State/.test(line.text);
      expect(hasLeft && hasRight).toBe(false);
    }
  });

  it("keeps the full-width header as a spanning line", async () => {
    const doc = await parseFixture("two_column.pdf");
    expect(findLine(doc, "jane.example@example.com").column).toBe(-1);
  });

  it("does not mistake right-aligned dates for a second column", async () => {
    for (const name of ["single_column.pdf", "aligned.pdf", "positional_gaps.pdf"]) {
      const doc = await parseFixture(name);
      expect(doc.layout[0]?.columnCount, name).toBe(1);
    }
  });
});

describe("segments and right alignment (aligned.pdf)", () => {
  it("splits org/location and role/dates into left and right segments", async () => {
    const doc = await parseFixture("aligned.pdf");
    const width = doc.layout[0]?.width ?? 0;
    const cases: Array<[string, string, string]> = [
      ["Example Robotics Pvt Ltd", "Example Robotics Pvt Ltd", "Springfield, Example State"],
      ["Software Engineering Intern", "Software Engineering Intern", "May 2023 - Aug 2023"],
      ["Data Engineer (Contract)", "Data Engineer (Contract)", "Jan 2022 - Apr 2023"],
      ["Example Institute of Technology", "Example Institute of Technology", "2018 - 2022"],
    ];
    for (const [start, left, right] of cases) {
      const line = findLine(doc, start);
      expect(line.segments.map((s) => s.text)).toEqual([left, right]);
      const [l, r] = line.segments;
      expect(l?.x0).toBeLessThan(60);
      expect(r?.x1).toBeGreaterThan(width - 60); // right-aligned to the margin
    }
  });

  it("reads real font names: org lines bold, role lines italic", async () => {
    const doc = await parseFixture("aligned.pdf");
    const org = findLine(doc, "Example Robotics Pvt Ltd");
    // Line-level style is character-weighted over the whole line (as in the Python
    // reference); the bold organisation shares its line with a regular location.
    const orgWords = org.words.filter((w) => !w.iconFont);
    expect(orgWords.slice(0, 4).every((w) => w.bold && w.fontName === "Helvetica-Bold")).toBe(true);
    expect(orgWords.slice(4).every((w) => !w.bold && w.fontName === "Helvetica")).toBe(true);
    expect(org.segments.map((s) => [s.bold, s.italic])).toEqual([
      [true, false],
      [false, false],
    ]);
    expect(findLine(doc, "Sample Analytics Labs").bold).toBe(true);
    const role = findLine(doc, "Software Engineering Intern");
    expect(role.italic).toBe(true);
    expect(role.bold).toBe(false);
    expect(role.fontName).toBe("Helvetica-Oblique");
  });

  it("styles each segment separately", async () => {
    const doc = await parseFixture("aligned.pdf");
    const [name, tech] = findLine(doc, "Pixel Garden").segments;
    expect(name?.bold).toBe(true);
    expect(tech?.italic).toBe(true);
    expect(tech?.bold).toBe(false);
  });
});

describe("icon fonts (aligned.pdf)", () => {
  it("flags icon glyphs, keeps them out of text but in rawText", async () => {
    const doc = await parseFixture("aligned.pdf");
    const contact = findLine(doc, "+1 555-010-0123");
    expect(contact.text).toBe("+1 555-010-0123 alex.sample@example.com example.com/in/alex-sample");
    expect(contact.rawText).toContain("#");
    expect(contact.rawText).toContain("§");
    const icons = contact.words.filter((w) => w.iconFont);
    expect(icons.map((w) => w.text)).toEqual(["#", "§", "#"]);
    expect(icons.every((w) => w.fontName === "FontAwesome")).toBe(true);
  });

  it("records count and font names only, and warns without content", async () => {
    const doc = await parseFixture("aligned.pdf");
    expect(doc.layout[0]?.iconFont).toEqual({ glyphCount: 3, fontNames: ["FontAwesome"] });
    const w = doc.warnings.find((x) => x.code === "icon_font_glyphs");
    expect(w).toBeDefined();
    expect(w?.message).not.toMatch(/[#§]|example/);
  });

  it("does not flag documents without icon fonts", async () => {
    const doc = await parseFixture("single_column.pdf");
    expect(doc.layout[0]?.iconFont.glyphCount).toBe(0);
    expect(doc.warnings.map((w) => w.code)).not.toContain("icon_font_glyphs");
  });
});

describe("layout signals", () => {
  it("flags the footer page number as an artifact", async () => {
    const doc = await parseFixture("single_column.pdf");
    expect(doc.layout[0]?.footerBandLineCount).toBe(1);
    const artifact = doc.lines.filter((l) => l.isPageArtifact);
    expect(artifact.map((l) => l.text)).toEqual(["1"]);
  });

  it("counts images from the operator list without breaking the parse", async () => {
    const doc = await parseFixture("aligned.pdf");
    expect(doc.layout[0]?.imageCount).toBe(1);
    expect(doc.sections.map((s) => s.kind)).toContain("experience");
  });

  it("records page size, counts and no images", async () => {
    const doc = await parseFixture("single_column.pdf");
    const p = doc.layout[0];
    expect(p?.width).toBe(612);
    expect(p?.height).toBe(792);
    expect(p?.imageCount).toBe(0);
    expect(p?.lineCount).toBe(doc.lines.length);
  });
});
