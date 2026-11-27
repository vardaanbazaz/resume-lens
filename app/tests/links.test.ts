import { describe, expect, it } from "vitest";
import { parseFixture } from "./helpers";

describe("link annotations (links.pdf)", () => {
  it("records http(s) and mailto annotations with top-left rects and labels", async () => {
    const doc = await parseFixture("links.pdf");
    expect(doc.links.map((l) => [l.url, l.label])).toEqual([
      ["https://www.linkedin.com/in/morgan-sample-000", "LinkedIn"],
      ["https://github.com/morgan-sample", "GitHub"],
      ["https://morgan-sample.example.dev/", "Portfolio"],
      ["mailto:morgan.sample@example.com", "Email"],
      ["https://github.com/morgan-sample/sample-tracker", "Sample Tracker"],
    ]);
    const contactLine = doc.lines.find((l) => l.text.includes("LinkedIn"));
    for (const link of doc.links.slice(0, 4)) {
      expect(link.page).toBe(1);
      expect(link.rect.top).toBeLessThan(contactLine?.bottom ?? 0);
      expect(link.rect.bottom).toBeGreaterThan(contactLine?.top ?? 0);
      expect(link.rect.x1).toBeGreaterThan(link.rect.x0);
    }
  });

  it("ignores javascript: and file: targets", async () => {
    const doc = await parseFixture("links.pdf");
    expect(doc.links.some((l) => /^(javascript|file):/i.test(l.url))).toBe(false);
  });

  it("builds contact links from the header annotations only, classified, with labels", async () => {
    const doc = await parseFixture("links.pdf");
    expect(doc.resume.contact).toEqual({
      email: "morgan.sample@example.com", // from the mailto annotation: no email in the text
      phone: "+911234506789",
      links: [
        {
          kind: "linkedin",
          url: "https://www.linkedin.com/in/morgan-sample-000",
          label: "LinkedIn",
          source: "annotation",
        },
        {
          kind: "github",
          url: "https://github.com/morgan-sample",
          label: "GitHub",
          source: "annotation",
        },
        {
          kind: "portfolio",
          url: "https://morgan-sample.example.dev/",
          label: "Portfolio",
          source: "annotation",
        },
      ],
    });
  });

  it("merges a text link and an annotation for the same profile", async () => {
    const doc = await parseFixture("single_column.pdf");
    expect(doc.resume.contact.links).toEqual([
      {
        kind: "github",
        url: "https://github.com/jane-example",
        label: "GitHub",
        source: "annotation",
      },
      {
        kind: "linkedin",
        url: "https://linkedin.com/in/jane-example-0000",
        label: "linkedin.com/in/jane-example-0000",
        source: "text",
      },
    ]);
  });
});
