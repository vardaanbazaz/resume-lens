import { describe, expect, it } from "vitest";
import { buildLine } from "../src/core/layout";
import type { Line } from "../src/core/models";
import { missingSpacesSuspected } from "../src/core/parse";
import {
  bulletFontText,
  type Fragment,
  isBoldFontName,
  isBulletFontName,
  isIconFontName,
  isItalicFontName,
  splitItem,
  stripSubsetPrefix,
  WORD_GAP_FACTOR,
  wordsFromRow,
} from "../src/core/words";

let seq = 0;
function frag(text: string, x0: number, opts: Partial<Fragment> = {}): Fragment {
  const size = opts.size ?? 10;
  return {
    text,
    x0,
    x1: x0 + Array.from(text).length * size * 0.5,
    top: 100,
    bottom: 110,
    size,
    fontName: "Body",
    bold: false,
    italic: false,
    iconFont: false,
    seq: seq++,
    breakBefore: false,
    spaceBefore: false,
    ...opts,
  };
}

/** Fragments laid out left to right with the given gaps (in points) between them. */
function laidOut(texts: string[], gaps: number[], size = 10): Fragment[] {
  const out: Fragment[] = [];
  let x = 50;
  texts.forEach((t, i) => {
    const f = frag(t, x, { size });
    out.push(f);
    x = f.x1 + (gaps[i] ?? 0);
  });
  return out;
}

describe("word gap rule", () => {
  it("joins fragments closer than WORD_GAP_FACTOR x size", () => {
    const below = (WORD_GAP_FACTOR - 0.05) * 10;
    const words = wordsFromRow(laidOut(["Post", "gre", "SQL"], [below, 0]));
    expect(words.map((w) => w.text)).toEqual(["PostgreSQL"]);
  });

  it("splits fragments at or beyond the threshold", () => {
    const at = WORD_GAP_FACTOR * 10;
    const words = wordsFromRow(laidOut(["Built", "a", "service"], [at, at + 1]));
    expect(words.map((w) => w.text)).toEqual(["Built", "a", "service"]);
  });

  it("scales with font size", () => {
    // 3pt is a word gap at 10pt but a letter gap at 20pt.
    expect(wordsFromRow(laidOut(["ab", "cd"], [3], 10))).toHaveLength(2);
    expect(wordsFromRow(laidOut(["ab", "cd"], [3], 20))).toHaveLength(1);
  });

  it("orders fragments by x regardless of content-stream order", () => {
    const [a, b] = laidOut(["left", "right"], [100]);
    expect(wordsFromRow([b as Fragment, a as Fragment]).map((w) => w.text)).toEqual([
      "left",
      "right",
    ]);
  });

  it("always breaks between icon and text glyphs, even with no gap", () => {
    const icon = frag("#", 50, { iconFont: true, fontName: "FontAwesome" });
    const text = frag("555-0100", icon.x1 + 0.5);
    const words = wordsFromRow([icon, text]);
    expect(words.map((w) => [w.text, w.iconFont])).toEqual([
      ["#", true],
      ["555-0100", false],
    ]);
  });

  it("drops overprinted duplicates (fake bold) and marks them bold", () => {
    const a = frag("Name", 50);
    const b = frag("Name", 50.3);
    const words = wordsFromRow([a, b]);
    expect(words.map((w) => [w.text, w.bold])).toEqual([["Name", true]]);
  });
});

describe("pdf.js whitespace markers between fragments", () => {
  it("break a tightly justified space at a font change (0.22 x size)", () => {
    const by = frag("by", 50);
    const pct = frag("40%", by.x1 + 2.2, { bold: true, seq: by.seq + 1, spaceBefore: true });
    expect(wordsFromRow([by, pct]).map((w) => w.text)).toEqual(["by", "40%"]);
  });

  it("are ignored without a real gap (kerning-sized)", () => {
    const a = frag("Post", 50);
    const b = frag("greSQL", a.x1 + 0.5, { seq: a.seq + 1, spaceBefore: true });
    expect(wordsFromRow([a, b]).map((w) => w.text)).toEqual(["PostgreSQL"]);
  });

  it("only apply to fragments adjacent in content order", () => {
    const by = frag("by", 50);
    const pct = frag("40%", by.x1 + 2.2, { seq: by.seq + 5, spaceBefore: true });
    expect(wordsFromRow([by, pct]).map((w) => w.text)).toEqual(["by40%"]);
  });
});

describe("items that already contain spaces", () => {
  it("splits on whitespace and estimates positions proportionally", () => {
    let n = 0;
    const base = {
      top: 0,
      bottom: 10,
      size: 10,
      fontName: "F",
      bold: false,
      italic: false,
      iconFont: false,
    };
    const frags = splitItem(base, "ab  cd", 100, 60, () => n++);
    expect(frags.map((f) => [f.text, f.x0, f.x1, f.breakBefore])).toEqual([
      ["ab", 100, 120, false],
      ["cd", 140, 160, true],
    ]);
  });

  it("honours a space inside an item even when the estimated gap is tiny", () => {
    let n = 0;
    const base = {
      top: 0,
      bottom: 10,
      size: 40,
      fontName: "F",
      bold: false,
      italic: false,
      iconFont: false,
    };
    // At 40pt the estimated gap (one char of a narrow item) is below the threshold.
    const frags = splitItem(base, "a b", 0, 6, () => n++);
    expect(wordsFromRow(frags).map((w) => w.text)).toEqual(["a", "b"]);
  });
});

describe("font name classification", () => {
  it("strips subset prefixes and detects bold / italic", () => {
    expect(stripSubsetPrefix("ABCDEF+CMBX10")).toBe("CMBX10");
    for (const n of [
      "Helvetica-Bold",
      "CMBX10",
      "LMRoman10-Bold",
      "Inter-SemiBold",
      "Arial-BoldMT",
    ]) {
      expect(isBoldFontName(n), n).toBe(true);
    }
    for (const n of ["Helvetica-Oblique", "CMTI10", "Times-Italic", "MinionPro-It", "CMSL10"]) {
      expect(isItalicFontName(n), n).toBe(true);
    }
    expect(isBoldFontName("Helvetica")).toBe(false);
    expect(isItalicFontName("CMR10")).toBe(false);
  });

  it("matches icon font names", () => {
    for (const n of ["FontAwesome", "FontAwesome6Free-Solid", "MaterialIcons-Regular"]) {
      expect(isIconFontName(n), n).toBe(true);
    }
    expect(isIconFontName("Helvetica")).toBe(false);
  });

  it("treats Word bullet fonts as bullet fonts, not icon fonts", () => {
    for (const n of ["Symbol", "SymbolMT", "Wingdings-Regular", "ZapfDingbats", "Dingbats"]) {
      expect(isIconFontName(n), n).toBe(false);
      expect(isBulletFontName(n), n).toBe(true);
    }
    expect(isBulletFontName("Helvetica")).toBe(false);
  });

  it("turns single glyphs of a bullet font into bullets and keeps longer runs", () => {
    expect(bulletFontText("n")).toBe("•");
    expect(bulletFontText(" \uf0b7 ")).toBe(" • ");
    expect(bulletFontText("αβγ")).toBe("αβγ");
  });
});

describe("missing_spaces_suspected", () => {
  function textLine(text: string): Line {
    let x = 0;
    const words = text.split(" ").map((t) => {
      const w = {
        text: t,
        x0: x,
        x1: x + t.length * 5,
        top: 0,
        bottom: 10,
        fontName: "F",
        size: 10,
        bold: false,
        italic: false,
        iconFont: false,
      };
      x = w.x1 + 3;
      return w;
    });
    return buildLine(words, 1, 0);
  }

  it("fires on glued text", () => {
    const lines = [
      textLine("Builtatelemetryservice forsimulatedwarehouserobots and cuttesttimeinhalf"),
      textLine("Maintainednightlyjobs for placeholderretaildata across manyregionsandteams"),
      textLine("Designed a routing service"),
    ];
    expect(missingSpacesSuspected(lines)).toBe(true);
  });

  it("stays quiet on normal text, URLs and emails", () => {
    const lines = [
      textLine("Designed a routing service for imaginary parcels across three regions"),
      textLine("someone.with.a.long.name@example.com https://example.com/a-very-long-profile-path"),
      textLine("Internationalization work on documentation"),
    ];
    expect(missingSpacesSuspected(lines)).toBe(false);
  });
});
