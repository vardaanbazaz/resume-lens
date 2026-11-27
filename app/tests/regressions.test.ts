/**
 * One regression test per failure in reference/python/KNOWN_ISSUES.md, plus the three problems
 * found on a real single-page resume in Phase 2A (false header/footer bands, Symbol bullets
 * flagged as icon glyphs, bullet markers kept in entry bullets).
 */

import { describe, expect, it } from "vitest";
import { parseFixture } from "./helpers";

describe("KNOWN_ISSUES.md regressions", () => {
  it("1. words are not glued together when the PDF draws no spaces", async () => {
    const doc = await parseFixture("positional_gaps.pdf");
    expect(doc.resume.experience[0]?.bullets[0]).toBe(
      "Designed a routing service for imaginary parcels across three regions",
    );
  });

  it("2. icon glyphs stay out of the contact fields", async () => {
    const doc = await parseFixture("aligned.pdf");
    const c = doc.resume.contact;
    expect(JSON.stringify(c)).not.toMatch(/[#§]/);
    expect(c.phone).toBe("+15550100123");
  });

  it("3. the role line is kept as the title, the bold line as the organisation", async () => {
    const doc = await parseFixture("three_projects.pdf");
    const e = doc.resume.experience[0];
    expect(e?.organization).toBe("Example Robotics Pvt Ltd");
    expect(e?.title).toBe("Software Engineering Intern (Internship)");
  });

  it("4. parentheses stay balanced in titles and organisations", async () => {
    const doc = await parseFixture("three_projects.pdf");
    const strings = doc.resume.experience.flatMap((e) => [e.title, e.organization]);
    expect(strings).toContain("Software Engineering Intern (Internship)");
    expect(strings).toContain("Example Defence Research Lab (EDRL)");
    for (const s of strings) {
      expect((s ?? "").split("(").length, s ?? "").toBe((s ?? "").split(")").length);
    }
    const aligned = await parseFixture("aligned.pdf");
    expect(aligned.resume.experience[1]?.title).toBe("Data Engineer (Contract)");
  });

  it("5. institution and year span are found when the years sit on the institution line", async () => {
    const doc = await parseFixture("three_projects.pdf");
    const e = doc.resume.education[0];
    expect([e?.institution, e?.start, e?.end]).toEqual([
      "Example Institute of Technology",
      "2022",
      "2026",
    ]);
  });

  it("6. three consecutive projects give three entries", async () => {
    for (const name of ["three_projects.pdf", "aligned.pdf", "dense.pdf"]) {
      const doc = await parseFixture(name);
      expect(doc.resume.projects, name).toHaveLength(3);
    }
  });

  it("7. suspicious results come with a warning", async () => {
    const swapped = await parseFixture("swapped.pdf");
    expect(swapped.warnings.map((w) => w.code)).toContain("experience_header_ambiguous");
    const aligned = await parseFixture("aligned.pdf");
    expect(aligned.warnings.map((w) => w.code)).toContain("icon_font_glyphs");
  });
});

describe("Phase 2A real-resume problems", () => {
  it("no false header/footer on a page filled to its edges", async () => {
    const doc = await parseFixture("dense.pdf");
    expect(doc.lines.some((l) => l.inHeaderBand || l.inFooterBand)).toBe(false);
  });

  it("no icon-font warning for Symbol / ZapfDingbats bullets", async () => {
    const doc = await parseFixture("word_bullets.pdf");
    expect(doc.warnings.map((w) => w.code)).not.toContain("icon_font_glyphs");
  });

  it("bullet markers are stripped from entry bullets", async () => {
    for (const name of ["three_projects.pdf", "word_bullets.pdf", "single_column.pdf"]) {
      const doc = await parseFixture(name);
      const bullets = [
        ...doc.resume.experience.flatMap((e) => e.bullets),
        ...doc.resume.projects.flatMap((p) => p.bullets),
      ];
      expect(bullets.length, name).toBeGreaterThan(0);
      for (const b of bullets) expect(b, name).not.toMatch(/^[•●▪◦·*–-]/u);
    }
  });
});
