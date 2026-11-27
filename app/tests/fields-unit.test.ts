import { describe, expect, it } from "vitest";
import { classifyLink, findEmail, findPhone, findTextUrls } from "../src/core/fields/contact";
import {
  isDateOnly,
  normalizeDate,
  parseDateRange,
  parseSingleDate,
} from "../src/core/fields/dates";
import { extractEducation, parseScore, splitDegree } from "../src/core/fields/education";
import {
  decide,
  geometryOf,
  groupEntries,
  isHeaderLine,
  keywordVotePair,
} from "../src/core/fields/entries";
import { buildExperienceEntry, extractExperience } from "../src/core/fields/experience";
import { extractProjects } from "../src/core/fields/projects";
import { extractSkills, splitLabel, splitSkillItems } from "../src/core/fields/skills";
import { bulletItems, splitTopLevel, stripBullet } from "../src/core/fields/text";
import { synthLine } from "./helpers";

describe("date parser", () => {
  it.each([
    ["Jan 2026 – Jun 2026", "2026-01", "2026-06"],
    ["2022 – 2026", "2022", "2026"],
    ["05/2021 - Present", "2021-05", "present"],
    ["Sept. 2020 to Current", "2020-09", "present"],
    ["March 2019 — Now", "2019-03", "present"],
    ["Aug 2023 - Ongoing", "2023-08", "present"],
    ["1/2020 - 12/2022", "2020-01", "2022-12"],
    ["December 2021 until July 2022", "2021-12", "2022-07"],
  ])("%s", (text, start, end) => {
    const m = parseDateRange(text);
    expect(m?.start).toBe(start);
    expect(m?.end).toBe(end);
    expect(m?.raw).toBe(text);
  });

  it("finds a range inside other text and keeps the raw string", () => {
    const m = parseDateRange("Engineer | Example Corp  Jan 2020 - Present");
    expect(m?.raw).toBe("Jan 2020 - Present");
  });

  it("does not read version numbers, phone numbers or scores as ranges", () => {
    expect(parseDateRange("Python 3.10 - 3.12")).toBeNull();
    expect(parseDateRange("+1 555-010-0123")).toBeNull();
    expect(parseDateRange("CGPA 8.1/10")).toBeNull();
    expect(parseDateRange("12345-2020")).toBeNull();
  });

  it("parses single dates and normalises", () => {
    expect(parseSingleDate("Completed July 2026")?.end).toBe("2026-07");
    expect(parseSingleDate("Expected 05/2027")?.end).toBe("2027-05");
    expect(parseSingleDate("Graduated 2019")?.end).toBe("2019");
    expect(normalizeDate("Present")).toBe("present");
    expect(normalizeDate("currently")).toBe("present");
    expect(normalizeDate("hello")).toBeNull();
  });

  it("recognises date-only text", () => {
    expect(isDateOnly("Mar 2020 - Present")).toBe(true);
    expect(isDateOnly("Completed July 2026")).toBe(true);
    expect(isDateOnly("(2019 – 2021)")).toBe(true);
    expect(isDateOnly("Example Corp 2019")).toBe(false);
  });
});

describe("skill splitter", () => {
  it("splits on commas, pipes, semicolons and bullets outside parentheses", () => {
    expect(splitSkillItems("React, Dexie.js (IndexedDB), FastAPI")).toEqual([
      "React",
      "Dexie.js (IndexedDB)",
      "FastAPI",
    ]);
    expect(splitSkillItems("Docker | Git | PostgreSQL (with PostGIS, TimescaleDB)")).toEqual([
      "Docker",
      "Git",
      "PostgreSQL (with PostGIS, TimescaleDB)",
    ]);
    expect(splitSkillItems("C++; C# • .NET · Go.")).toEqual(["C++", "C#", ".NET", "Go"]);
  });

  it("drops proficiency words, table headers and sentences", () => {
    expect(splitSkillItems("Python, Advanced, Skill")).toEqual(["Python"]);
    expect(
      splitSkillItems("I worked on many different things across several teams for years"),
    ).toEqual([]);
  });

  it("splits a short label from the list", () => {
    expect(splitLabel("Languages: Go, Python")).toEqual(["Languages", "Go, Python"]);
    expect(splitLabel("Cloud & DevOps: AWS")).toEqual(["Cloud & DevOps", "AWS"]);
    expect(splitLabel("Go, Python: the good parts")).toBeNull();
    expect(splitLabel("A very long label with many words: x")).toBeNull();
  });

  it("joins a wrapped label line before splitting, so a parenthesis across lines stays whole", () => {
    const lines = [
      synthLine("Frameworks: React, Dexie.js", { top: 100 }),
      synthLine("(IndexedDB), Express", { top: 112, x0: 70 }),
      synthLine("Tools: Git", { top: 124 }),
    ];
    const skills = extractSkills(lines);
    expect(skills.groups).toEqual([
      { label: "Frameworks", items: ["React", "Dexie.js (IndexedDB)", "Express"] },
      { label: "Tools", items: ["Git"] },
    ]);
    expect(skills.all).toEqual(["React", "Dexie.js (IndexedDB)", "Express", "Git"]);
  });

  it("supports plain lists without labels and de-duplicates case-insensitively", () => {
    const skills = extractSkills([
      synthLine("• Python, SQL", { top: 100 }),
      synthLine("• python, Excel", { top: 112 }),
    ]);
    expect(skills.groups).toEqual([]);
    expect(skills.all).toEqual(["Python", "SQL", "Excel"]);
  });
});

describe("bullets and continuations", () => {
  it("strips every supported marker", () => {
    for (const m of ["•", "–", "-", "·", "▪", "◦", "*"]) {
      expect(stripBullet(`${m} Built a thing`)).toEqual({ bullet: true, text: "Built a thing" });
    }
    expect(stripBullet("•Built")).toEqual({ bullet: true, text: "Built" });
    expect(stripBullet("-5% latency")).toEqual({ bullet: false, text: "-5% latency" });
    expect(stripBullet("Plain line")).toEqual({ bullet: false, text: "Plain line" });
  });

  it("joins a non-bullet line after a bullet, whatever its indentation", () => {
    const items = bulletItems([
      synthLine("• Built a pipeline that", { top: 100 }),
      synthLine("processed fake orders.", { top: 112, x0: 54 }),
      synthLine("• Second bullet", { top: 124 }),
      synthLine("wrapped far right", { top: 136, x0: 200 }),
    ]);
    expect(items.map((i) => i.text)).toEqual([
      "Built a pipeline that processed fake orders.",
      "Second bullet wrapped far right",
    ]);
  });

  it("splits only outside brackets", () => {
    expect(splitTopLevel("a | b (c | d) | e", /\s*\|\s*/)).toEqual(["a", "b (c | d)", "e"]);
  });
});

describe("entry headers", () => {
  const right = { text: "Jan 2020 - Present", x1: 558 };

  it("a bold run followed by a separator is a header even when most text is regular", () => {
    const line = synthLine("Parcel Router | Go, Redis, Docker, Kubernetes", {
      wordStyles: [{ bold: true }, { bold: true }],
    });
    expect(isHeaderLine(line, { rightEdge: 558 })).toBe(true);
  });

  it("a wrapped bullet that starts with one bold word is not a header", () => {
    const line = synthLine("Kubernetes cluster upgrades for the imaginary platform team", {
      wordStyles: [{ bold: true }],
    });
    expect(isHeaderLine(line, { rightEdge: 558 })).toBe(false);
  });

  it("a bold label ending with ':' is not a header", () => {
    const line = synthLine("Tech stack: React, Node", {
      wordStyles: [{ bold: true }, { bold: true }],
    });
    expect(isHeaderLine(line, { rightEdge: 558 })).toBe(false);
  });

  it("a bold left segment with a right-aligned segment is a header", () => {
    const line = synthLine("Example Corp", { bold: true, right });
    expect(isHeaderLine(line, geometryOf([line]))).toBe(true);
  });

  it("a date alone never starts an entry", () => {
    const lines = [
      synthLine("Engineer | Example Corp", { bold: true, top: 100 }),
      synthLine("• Did a thing", { top: 112 }),
      synthLine("2019 - 2020", { top: 124 }),
    ];
    const blocks = groupEntries(lines, geometryOf(lines));
    expect(blocks).toHaveLength(1);
    expect(blocks[0]?.items).toEqual(["Did a thing 2019 - 2020"]);
  });

  it("caps the header block at one companion line", () => {
    const lines = [
      synthLine("Backend Developer at Example Freight Company", { bold: true, top: 100 }),
      synthLine("Designed a routing service", { top: 112 }),
      synthLine("Reduced batch time", { top: 124 }),
    ];
    const blocks = groupEntries(lines, geometryOf(lines));
    expect(blocks[0]?.header).toHaveLength(1);
    expect(blocks[0]?.items).toEqual(["Designed a routing service", "Reduced batch time"]);
  });
});

describe("role vs organisation", () => {
  it("decides from agreeing style and pairing votes, else keywords", () => {
    expect(decide("org", "org", "role")).toBe("org");
    expect(decide("org", "role", "role")).toBe("role");
    expect(decide("org", "role", null)).toBeNull();
    expect(decide(null, "role", null)).toBe("role");
    expect(decide(null, null, "org")).toBe("org");
  });

  it("keyword hints: role words vs organisation words", () => {
    expect(keywordVotePair("Software Engineer", "Example Widgets Inc.")).toBe("role");
    expect(keywordVotePair("Example Labs", "Data Analyst")).toBe("org");
    expect(keywordVotePair("Night Owl", "Moonlight Collective")).toBeNull();
  });

  it("keeps parentheses balanced in titles and organisations", () => {
    const lines = [
      synthLine("Defence Research Establishment (DRDO)", {
        bold: true,
        top: 100,
        right: { text: "New Delhi, India" },
      }),
      synthLine("Research Intern (Internship)", {
        italic: true,
        top: 112,
        right: { text: "Jan 2026 – Jun 2026", italic: true },
      }),
    ];
    const e = buildExperienceEntry(lines, geometryOf(lines));
    expect(e.organization).toBe("Defence Research Establishment (DRDO)");
    expect(e.title).toBe("Research Intern (Internship)");
    expect(e.location).toBe("New Delhi, India");
    expect([e.start, e.end, e.dateRaw]).toEqual(["2026-01", "2026-06", "Jan 2026 – Jun 2026"]);
  });

  it("supports a date range on the organisation line", () => {
    const lines = [
      synthLine("Example Systems Pvt Ltd", {
        bold: true,
        top: 100,
        right: { text: "2021 - 2023" },
      }),
      synthLine("Backend Developer", { italic: true, top: 112, right: { text: "Remote" } }),
    ];
    const e = buildExperienceEntry(lines, geometryOf(lines));
    expect([e.title, e.organization, e.location]).toEqual([
      "Backend Developer",
      "Example Systems Pvt Ltd",
      "Remote",
    ]);
  });

  it("supports role first and organisation second on one line", () => {
    const lines = [synthLine("Data Analyst Intern, Sample Analytics Ltd", { bold: true })];
    const e = buildExperienceEntry(lines, geometryOf(lines));
    expect([e.title, e.organization]).toEqual(["Data Analyst Intern", "Sample Analytics Ltd"]);
  });

  it("gives a second role under the same organisation its own entry", () => {
    const lines = [
      synthLine("Example Corp Inc", { bold: true, top: 100, right: { text: "Austin, TX" } }),
      synthLine("Senior Engineer", { italic: true, top: 112, right: { text: "2022 - Present" } }),
      synthLine("• Led a thing", { top: 124 }),
      synthLine("Engineer", { italic: true, top: 136, right: { text: "2019 - 2022" } }),
      synthLine("• Built a thing", { top: 148 }),
    ];
    const entries = extractExperience(lines);
    expect(entries.map((e) => [e.title, e.organization, e.start, e.bullets])).toEqual([
      ["Senior Engineer", "Example Corp Inc", "2022", ["Led a thing"]],
      ["Engineer", "Example Corp Inc", "2019", ["Built a thing"]],
    ]);
  });

  it("marks an entry ambiguous and keeps both strings when nothing decides", () => {
    const lines = [synthLine("Night Owl | Moonlight Collective", { bold: true })];
    const e = buildExperienceEntry(lines, geometryOf(lines));
    expect(e.ambiguous).toBe(true);
    expect([e.title, e.organization]).toEqual([null, null]);
    expect(e.header).toEqual(["Night Owl", "Moonlight Collective"]);
  });
});

describe("projects", () => {
  it("splits title from technologies with the per-word bold flag", () => {
    const lines = [
      synthLine("Pixel Garden (Canvas) | TypeScript, Dexie.js (IndexedDB)", {
        wordStyles: [{ bold: true }, { bold: true }, { bold: true }],
        top: 100,
      }),
      synthLine("• Grew plants", { top: 112 }),
    ];
    expect(extractProjects(lines)).toEqual([
      {
        title: "Pixel Garden (Canvas)",
        technologies: ["TypeScript", "Dexie.js (IndexedDB)"],
        start: null,
        end: null,
        dateRaw: null,
        bullets: ["Grew plants"],
      },
    ]);
  });

  it("reads a right-aligned date as a date, not technologies", () => {
    const lines = [synthLine("Resume Toolkit", { bold: true, right: { text: "2022" } })];
    const [p] = extractProjects(lines);
    expect(p?.technologies).toEqual([]);
    expect(p?.dateRaw).toBe("2022");
  });
});

describe("education helpers", () => {
  it("parses scores", () => {
    expect(parseScore("CGPA 7.57 / 10")?.score).toEqual({
      raw: "CGPA 7.57 / 10",
      value: 7.57,
      outOf: 10,
    });
    expect(parseScore("CGPA: 8.1/10")?.score.value).toBe(8.1);
    expect(parseScore("GPA 3.8/4.0")?.score).toMatchObject({ value: 3.8, outOf: 4 });
    expect(parseScore("Percentage: 91.4%")?.score).toMatchObject({ value: 91.4, outOf: 100 });
    expect(parseScore("Scored 88%")?.score).toMatchObject({ value: 88, outOf: 100 });
    expect(parseScore("Example University")).toBeNull();
  });

  it("splits degree and field on ' in '", () => {
    expect(splitDegree("Bachelor of Technology in Computer Science")).toEqual([
      "Bachelor of Technology",
      "Computer Science",
    ]);
    expect(splitDegree("B.E. in Electronics")).toEqual(["B.E.", "Electronics"]);
    expect(splitDegree("M.Sc Data Science")).toEqual(["M.Sc Data Science", null]);
  });
});

describe("contact helpers", () => {
  it.each([
    ["+91 12345 06789", "+911234506789"],
    ["+91-1234506789", "+911234506789"],
    ["012345 06789", "01234506789"],
    ["1234506789", "1234506789"],
    ["+1 (555) 010-0166", "+15550100166"],
    ["(555) 010-0166", "5550100166"],
    ["555.010.0166", "5550100166"],
    ["+1 555-010-0123", "+15550100123"],
  ])("phone %s", (text, expected) => {
    expect(findPhone(`call ${text} today`)).toBe(expected);
  });

  it("rejects date ranges and scores as phones", () => {
    expect(findPhone("05/2021 - 08/2023")).toBeNull();
    expect(findPhone("2019 - 2023 2024")).toBeNull();
    expect(findPhone("555-0142")).toBeNull();
  });

  it("finds emails and URLs without mixing them up", () => {
    const text = "jane@example.com | linkedin.com/in/jane | https://github.com/jane | Dexie.js";
    expect(findEmail(text)).toBe("jane@example.com");
    expect(findTextUrls(text)).toEqual(["linkedin.com/in/jane", "https://github.com/jane"]);
  });

  it("classifies links", () => {
    expect(classifyLink("https://www.linkedin.com/in/x", "LinkedIn")).toBe("linkedin");
    expect(classifyLink("https://github.com/x", "GitHub")).toBe("github");
    expect(classifyLink("https://x.github.io", "x.github.io")).toBe("portfolio");
    expect(classifyLink("https://x.example.dev", "Portfolio")).toBe("portfolio");
    expect(classifyLink("https://leetcode.com/x", "LeetCode")).toBe("other");
  });
});

describe("robustness on real-world header variants", () => {
  const loc = { text: "Pune, India" };
  const dates = { text: "Jan 2026 - Jun 2026", italic: true };

  it("a comma inside the organisation line does not hide the role line", () => {
    const lines = [
      synthLine("Example Research Centre, EXRL", { bold: true, top: 100, right: loc }),
      synthLine("Research Intern", { italic: true, top: 112, right: dates }),
    ];
    const e = buildExperienceEntry(lines, geometryOf(lines));
    expect([e.organization, e.title, e.location]).toEqual([
      "Example Research Centre, EXRL",
      "Research Intern",
      "Pune, India",
    ]);
  });

  it("a ' | Team' suffix on the organisation line keeps the role from line 2", () => {
    const lines = [
      synthLine("Example Robotics Pvt Ltd | Perception Team", { bold: true, top: 100, right: loc }),
      synthLine("Software Engineer", { italic: true, top: 112, right: dates }),
    ];
    const e = buildExperienceEntry(lines, geometryOf(lines));
    expect([e.organization, e.title]).toEqual(["Example Robotics Pvt Ltd", "Software Engineer"]);
    expect(e.header).toEqual(["Example Robotics Pvt Ltd", "Perception Team", "Software Engineer"]);
  });

  it("one overflowing bullet does not hide the right-aligned segments", () => {
    const text =
      "• Wrote a very long bullet with an unbreakable https://example.com/a/really/long/path/here";
    const probe = synthLine(text, { top: 124 });
    const overflow = synthLine(text, { top: 124, x0: 54 + (578 - probe.x1) });
    expect(overflow.x1).toBeCloseTo(578);
    const lines = [
      synthLine("Example Robotics Pvt Ltd", { bold: true, top: 100, right: loc }),
      synthLine("Software Engineer", { italic: true, top: 112, right: dates }),
      overflow,
    ];
    const [e] = extractExperience(lines);
    expect([e?.organization, e?.title, e?.location, e?.start]).toEqual([
      "Example Robotics Pvt Ltd",
      "Software Engineer",
      "Pune, India",
      "2026-01",
    ]);
  });

  it("education: a wrapped coursework bullet stays one note", () => {
    const lines = [
      synthLine("Example University", { bold: true, top: 100, right: { text: "2022 - 2026" } }),
      synthLine("B.Tech in Computer Science", { italic: true, top: 112 }),
      synthLine("• Coursework: Data Structures, Operating Systems,", { top: 124 }),
      synthLine("Databases, Computer Networks", { top: 136, x0: 66 }),
    ];
    const [e] = extractEducation(lines);
    expect(e?.notes).toEqual([
      "Coursework: Data Structures, Operating Systems, Databases, Computer Networks",
    ]);
    expect([e?.institution, e?.degree, e?.field]).toEqual([
      "Example University",
      "B.Tech",
      "Computer Science",
    ]);
  });

  it("skills: a wrapped unlabelled bullet is joined before splitting", () => {
    const skills = extractSkills([
      synthLine("• Excel, Power", { top: 100 }),
      synthLine("BI, Tableau", { top: 112, x0: 66 }),
    ]);
    expect(skills.all).toEqual(["Excel", "Power BI", "Tableau"]);
  });
});
