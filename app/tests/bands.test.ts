import { describe, expect, it } from "vitest";
import { linePitch, markBands } from "../src/core/layout";
import type { Line } from "../src/core/models";
import { parseFixture, synthLine } from "./helpers";

function page(
  n: number,
  specs: Array<[string, number]>,
): { page: number; height: number; lines: Line[] } {
  return { page: n, height: 792, lines: specs.map(([t, top]) => synthLine(t, { top, page: n })) };
}

/** Body lines every 14 pt from `from` to `to`. */
function body(from: number, to: number, prefix = "Body"): Array<[string, number]> {
  const out: Array<[string, number]> = [];
  for (let top = from; top <= to; top += 14) out.push([`${prefix} line at x${top}x`, top]);
  return out;
}

describe("header / footer bands", () => {
  it("dense.pdf: content near both edges, no line flagged", async () => {
    const doc = await parseFixture("dense.pdf");
    const lines = doc.lines.filter((l) => l.text !== "");
    expect(lines[0]?.top).toBeLessThan(30);
    expect(792 - (lines.at(-1)?.bottom ?? 0)).toBeLessThan(30);
    expect(lines.filter((l) => l.inHeaderBand || l.inFooterBand)).toEqual([]);
    expect(lines.filter((l) => l.isPageArtifact)).toEqual([]);
    expect(doc.layout[0]?.headerBandLineCount).toBe(0);
    expect(doc.layout[0]?.footerBandLineCount).toBe(0);
    // The name and the last skills line stay in sections (fields: fields-golden.test.ts).
    expect(doc.sections[0]?.text[0]).toBe("Riley Placeholder");
    expect(doc.sections.at(-1)?.text.at(-1)).toBe("Frameworks: React, Express, Django, Flask");
  });

  it("single_column.pdf: an isolated page number is a footer artifact", async () => {
    const doc = await parseFixture("single_column.pdf");
    expect(doc.layout[0]?.footerBandLineCount).toBe(1);
    expect(doc.layout[0]?.headerBandLineCount).toBe(0);
    expect(doc.lines.filter((l) => l.isPageArtifact).map((l) => l.text)).toEqual(["1"]);
  });

  it("rule (a): an edge line needs a gap above 2.5 x the line pitch", () => {
    const isolated = page(1, [["Running header", 20], ...body(100, 700)]);
    const close = page(1, [["Name at the top", 20], ...body(40, 700)]);
    markBands([isolated]);
    markBands([close]);
    expect(isolated.lines[0]?.inHeaderBand).toBe(true);
    expect(isolated.lines.slice(1).some((l) => l.inHeaderBand)).toBe(false);
    expect(close.lines.some((l) => l.inHeaderBand)).toBe(false);
  });

  it("rule (a): a line outside the outer 8% is never a band line", () => {
    const p = page(1, [...body(200, 600), ["Far below", 700]]);
    markBands([p]);
    expect(p.lines.some((l) => l.inFooterBand)).toBe(false);
  });

  it("rule (b): text repeated at the same height on two pages is a band, digits normalised", () => {
    const p1 = page(1, [["Jane Example - Page 1", 40], ...body(52, 700, "First")]);
    const p2 = page(2, [["Jane Example - Page 2", 41.5], ...body(52, 700, "Second")]);
    markBands([p1, p2]);
    expect(p1.lines[0]?.inHeaderBand).toBe(true);
    expect(p2.lines[0]?.inHeaderBand).toBe(true);
    expect([...p1.lines, ...p2.lines].filter((l) => l.inHeaderBand || l.inFooterBand)).toHaveLength(
      2,
    );
  });

  it("rule (b): a repeat more than 3 pt away does not count", () => {
    const far1 = page(1, [["Confidential draft 1", 500], ...body(100, 480, "First")]);
    const far2 = page(2, [["Confidential draft 2", 510], ...body(100, 480, "Second")]);
    markBands([far1, far2]);
    expect(far1.lines[0]?.inFooterBand).toBe(false);
    const near1 = page(1, [["Confidential draft 1", 500], ...body(100, 480, "First")]);
    const near2 = page(2, [["Confidential draft 2", 502], ...body(100, 480, "Second")]);
    markBands([near1, near2]);
    expect(near1.lines[0]?.inFooterBand).toBe(true);
  });

  it("line pitch ignores lines that share a baseline (two columns)", () => {
    const lines = [
      synthLine("left a", { top: 100 }),
      synthLine("right a", { top: 100, x0: 330 }),
      synthLine("left b", { top: 114 }),
      synthLine("right b", { top: 114.4, x0: 330 }),
      synthLine("left c", { top: 128 }),
    ];
    expect(linePitch(lines)).toBe(14);
    expect(linePitch(lines.slice(0, 2))).toBeNull();
  });
});

describe("bullet fonts (word_bullets.pdf)", () => {
  it("renders Symbol and ZapfDingbats bullets as '•' in text", async () => {
    const doc = await parseFixture("word_bullets.pdf");
    const bulletLines = doc.lines.filter((l) => l.words[0]?.text === "•");
    expect(bulletLines.map((l) => l.words[0]?.fontName)).toEqual([
      "Symbol",
      "Symbol",
      "ZapfDingbats",
      "ZapfDingbats",
    ]);
    expect(bulletLines.every((l) => l.text.startsWith("• "))).toBe(true);
  });

  it("raises no icon-font warning and counts no icon glyphs", async () => {
    const doc = await parseFixture("word_bullets.pdf");
    expect(doc.layout[0]?.iconFont).toEqual({ glyphCount: 0, fontNames: [] });
    expect(doc.warnings.map((w) => w.code)).not.toContain("icon_font_glyphs");
  });
});
