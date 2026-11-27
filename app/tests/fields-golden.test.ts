/**
 * Golden tests: expected fields for every fixture, written by hand from the fixture sources
 * (tools/make_fixtures.py and reference/python/tests/pdf_factory.py), not from parser output.
 */

import { describe, expect, it } from "vitest";
import type { ExperienceEntry } from "../src/core/models";
import { parseFixture } from "./helpers";

function exp(e: Partial<ExperienceEntry>): ExperienceEntry {
  return {
    title: null,
    organization: null,
    location: null,
    start: null,
    end: null,
    dateRaw: null,
    bullets: [],
    ambiguous: false,
    header: [],
    ...e,
  };
}

function codes(doc: { warnings: { code: string }[] }): string[] {
  return doc.warnings.map((w) => w.code);
}

describe("three_projects.pdf (main real-world layout)", () => {
  it("name, contact and summary", async () => {
    const { resume } = await parseFixture("three_projects.pdf");
    expect(resume.name).toBe("Jordan Placeholder");
    expect(resume.contact).toEqual({
      email: "jordan.placeholder@example.com",
      phone: "+911234506780",
      links: [
        {
          kind: "linkedin",
          url: "https://linkedin.com/in/jordan-ph",
          label: "linkedin.com/in/jordan-ph",
          source: "text",
        },
      ],
    });
    expect(resume.summary).toBe(
      "Backend developer who builds imaginary data tools for fictional teams and enjoys writing tests for synthetic documents.",
    );
  });

  it("experience", async () => {
    const { resume } = await parseFixture("three_projects.pdf");
    expect(resume.experience).toEqual([
      exp({
        title: "Software Engineering Intern (Internship)",
        organization: "Example Robotics Pvt Ltd",
        location: "Pune, India",
        start: "2026-01",
        end: "2026-06",
        dateRaw: "Jan 2026 – Jun 2026",
        bullets: [
          "Built a telemetry service for simulated robots that streamed sensor data to a dashboard used by the demo team.",
          "Cut test time in half.",
        ],
        header: ["Example Robotics Pvt Ltd", "Software Engineering Intern (Internship)"],
      }),
      exp({
        title: "Research Intern",
        organization: "Example Defence Research Lab (EDRL)",
        location: "Bengaluru, India",
        start: "2025-05",
        end: "2025-07",
        dateRaw: "05/2025 - 07/2025",
        bullets: ["Prototyped a fake signal classifier."],
        header: ["Example Defence Research Lab (EDRL)", "Research Intern"],
      }),
    ]);
  });

  it("three projects, wrapped bullets joined", async () => {
    const { resume } = await parseFixture("three_projects.pdf");
    expect(resume.projects).toEqual([
      {
        title: "Parcel Router",
        technologies: ["Go", "Redis", "Docker"],
        start: "2025-03",
        end: "2025-03",
        dateRaw: "Mar 2025",
        bullets: [
          "Shortest-path routing over a toy city graph with caching of popular routes and a small benchmark suite.",
        ],
      },
      {
        title: "Budget Bot",
        technologies: ["Python", "SQLite"],
        start: null,
        end: null,
        dateRaw: null,
        bullets: [
          "Chat bot that categorises fake transactions.",
          "Exports monthly summaries as CSV files for an imaginary accountant who prefers spreadsheets.",
        ],
      },
      {
        title: "Pixel Garden",
        technologies: ["TypeScript", "Dexie.js (IndexedDB)", "React"],
        start: null,
        end: null,
        dateRaw: null,
        bullets: ["Canvas game about growing imaginary plants."],
      },
    ]);
  });

  it("education", async () => {
    const { resume } = await parseFixture("three_projects.pdf");
    expect(resume.education).toEqual([
      {
        institution: "Example Institute of Technology",
        degree: "Bachelor of Technology",
        field: "Computer Science",
        start: "2022",
        end: "2026",
        score: { raw: "CGPA 7.57 / 10", value: 7.57, outOf: 10 },
        notes: ["Coursework: Data Structures, Operating Systems, Databases"],
      },
      {
        institution: "Sample Senior Secondary School",
        degree: "Class XII",
        field: null,
        start: "2020",
        end: "2022",
        score: { raw: "Percentage: 91.4%", value: 91.4, outOf: 100 },
        notes: [],
      },
      {
        institution: "Example Online University",
        degree: "Diploma",
        field: "Data Science",
        start: "2025",
        end: "2026",
        score: null,
        notes: ["Completed July 2026"],
      },
    ]);
  });

  it("skills, publications, certifications, no warnings", async () => {
    const doc = await parseFixture("three_projects.pdf");
    const { resume } = doc;
    expect(resume.skills.groups).toEqual([
      { label: "Languages", items: ["Go", "Python", "TypeScript", "SQL"] },
      {
        label: "Frameworks",
        items: ["React", "Dexie.js (IndexedDB)", "FastAPI", "Express", "Django"],
      },
      { label: "Tools", items: ["Git", "Docker", "Linux"] },
    ]);
    expect(resume.skills.all).toHaveLength(12);
    expect(resume.publications).toEqual([
      { text: "Placeholder Methods for Synthetic Resumes, Example Workshop, 2025", date: "2025" },
    ]);
    expect(resume.certifications).toEqual([
      { text: "Example Cloud Practitioner (fictional), Aug 2024", date: "2024-08" },
      { text: "Imaginary Data Engineering Certificate", date: null },
    ]);
    expect(codes(doc)).toEqual([]);
  });
});

describe("swapped.pdf (role + dates first, organisation + location second)", () => {
  it("uses keywords when style and pairing disagree, else marks the entry ambiguous", async () => {
    const doc = await parseFixture("swapped.pdf");
    expect(
      doc.resume.experience.map((e) => [
        e.title,
        e.organization,
        e.location,
        e.start,
        e.end,
        e.ambiguous,
      ]),
    ).toEqual([
      [
        "Backend Developer",
        "Example Systems Pvt Ltd",
        "Hyderabad, India",
        "2023-08",
        "present",
        false,
      ],
      ["Data Analyst", "Sample University", "Example City", "2021", "2023", false],
      [null, null, "Remote", "2019", "2021", true],
    ]);
    expect(doc.resume.experience[2]?.header).toEqual(["Night Owl", "Moonlight Collective"]);
    expect(doc.resume.contact.phone).toBe("+15550100166");
    const w = doc.warnings.find((x) => x.code === "experience_header_ambiguous");
    expect(w?.message).not.toMatch(/Night|Moonlight/);
    expect(codes(doc)).toEqual(["experience_header_ambiguous"]);
  });
});

describe("aligned.pdf", () => {
  it("fields", async () => {
    const doc = await parseFixture("aligned.pdf");
    const { resume } = doc;
    expect(resume.name).toBe("Alex Sample");
    expect(resume.contact.email).toBe("alex.sample@example.com");
    expect(resume.contact.phone).toBe("+15550100123");
    expect(resume.experience.map((e) => [e.title, e.organization, e.location, e.dateRaw])).toEqual([
      [
        "Software Engineering Intern",
        "Example Robotics Pvt Ltd",
        "Springfield, Example State",
        "May 2023 - Aug 2023",
      ],
      ["Data Engineer (Contract)", "Sample Analytics Labs", "Remote", "Jan 2022 - Apr 2023"],
    ]);
    expect(resume.experience[0]?.bullets).toEqual([
      "Built a telemetry dashboard for simulated warehouse robots.",
      "Cut test-suite time in half by parallelising fixture setup.",
    ]);
    expect(resume.projects.map((p) => [p.title, p.technologies])).toEqual([
      ["Parcel Router", ["Go", "Redis"]],
      ["Budget Bot", ["Python"]],
      ["Pixel Garden", ["TypeScript"]],
    ]);
    expect(resume.education).toEqual([
      {
        institution: "Example Institute of Technology",
        degree: "B.E.",
        field: "Electronics",
        start: "2018",
        end: "2022",
        score: { raw: "CGPA: 8.1/10", value: 8.1, outOf: 10 },
        notes: [],
      },
    ]);
    expect(resume.skills.groups).toEqual([
      { label: "Languages", items: ["Go", "Python", "TypeScript", "SQL"] },
    ]);
    expect(codes(doc)).toEqual(["icon_font_glyphs"]);
  });
});

describe("single_column.pdf (Phase 1 fixture)", () => {
  it("fields", async () => {
    const doc = await parseFixture("single_column.pdf");
    const { resume } = doc;
    expect(resume.name).toBe("Jane Q. Example");
    expect(resume.contact.email).toBe("jane.example@example.com");
    expect(resume.contact.phone).toBe("+15550100199");
    expect(resume.summary).toBe(
      "Backend engineer who builds reliable data services for fictional companies.",
    );
    expect(resume.experience).toEqual([
      exp({
        title: "Software Engineer",
        organization: "Example Widgets Inc.",
        start: "2021-01",
        end: "present",
        dateRaw: "Jan 2021 - Present",
        bullets: [
          "Built an event pipeline that processed synthetic orders for the demo team and cut end-to-end latency by forty percent.",
          "Reduced cloud spend through right-sizing of test clusters.",
        ],
        header: ["Software Engineer", "Example Widgets Inc."],
      }),
      exp({
        title: "Data Analyst Intern",
        organization: "Sample Analytics Ltd",
        start: "2019-06",
        end: "2020-12",
        dateRaw: "Jun 2019 – Dec 2020",
        bullets: ["Automated weekly reporting for placeholder clients."],
        header: ["Data Analyst Intern", "Sample Analytics Ltd"],
      }),
    ]);
    expect(resume.education).toEqual([
      {
        institution: "Example Institute of Technology",
        degree: "B.Tech",
        field: "Computer Science",
        start: "2015",
        end: "2019",
        score: { raw: "CGPA: 8.7/10", value: 8.7, outOf: 10 },
        notes: [],
      },
    ]);
    expect(resume.skills.groups).toEqual([
      { label: "Languages", items: ["Python", "Go", "SQL"] },
      { label: "Tools", items: ["Docker", "Git", "PostgreSQL (with PostGIS, TimescaleDB)"] },
    ]);
    expect(resume.projects).toEqual([
      {
        title: "Resume Toolkit",
        technologies: [],
        start: "2022",
        end: "2022",
        dateRaw: "2022",
        bullets: ["Wrote a rule-based parser for synthetic documents."],
      },
    ]);
    expect(resume.certifications).toEqual([
      { text: "Example Cloud Practitioner (fictional)", date: null },
    ]);
    expect(codes(doc)).toEqual([]);
  });
});

describe("two_column.pdf and table.pdf (Phase 1 fixtures)", () => {
  it("two_column: dates on their own line, degree-first education", async () => {
    const { resume } = await parseFixture("two_column.pdf");
    expect(resume.experience.map((e) => [e.title, e.organization, e.start, e.end])).toEqual([
      ["Platform Engineer", "Demo Systems Corp", "2020-03", "present"],
    ]);
    expect(resume.experience[0]?.bullets).toHaveLength(5);
    expect(resume.skills.all).toEqual([
      "Kotlin",
      "Rust",
      "Terraform",
      "Kafka",
      "Redis",
      "Grafana",
      "Kubernetes",
      "Helm",
      "Argo",
      "Bash",
      "Make",
      "Nix",
    ]);
    expect(resume.education.map((e) => [e.institution, e.degree, e.field, e.start, e.end])).toEqual(
      [["Example State University", "M.Sc Data Science", null, "2018", "2020"]],
    );
  });

  it("table: skill cells without proficiency words or headers", async () => {
    const doc = await parseFixture("table.pdf");
    expect(doc.resume.skills.all).toEqual(["Python", "SQL", "Go"]);
    expect(doc.resume.experience.map((e) => [e.title, e.organization, e.start, e.end])).toEqual([
      ["Support Engineer", "Placeholder Labs", "2019", "2021"],
    ]);
  });
});

describe("positional_gaps.pdf", () => {
  it("' at ' header, unbulleted body lines, years without a dash", async () => {
    const doc = await parseFixture("positional_gaps.pdf");
    const { resume } = doc;
    expect(resume.name).toBe("Sam Placeholder");
    expect(resume.contact.email).toBe("sam.placeholder@example.com");
    expect(resume.contact.phone).toBeNull(); // "555-0142" is too short to be a phone number
    expect(resume.experience).toEqual([
      exp({
        title: "Backend Developer",
        organization: "Example Freight Company",
        bullets: [
          "Designed a routing service for imaginary parcels across three regions",
          "Reduced nightly batch time from four hours to forty minutes",
        ],
        header: ["Backend Developer", "Example Freight Company"],
      }),
    ]);
    expect(resume.education.map((e) => [e.institution, e.degree, e.field, e.start, e.end])).toEqual(
      [
        [
          "Example Polytechnic University",
          "Bachelor of Science",
          "Computer Engineering",
          "2016",
          "2020",
        ],
      ],
    );
  });
});

describe("dense.pdf and word_bullets.pdf", () => {
  it("dense: every entry found", async () => {
    const { resume } = await parseFixture("dense.pdf");
    expect(resume.experience.map((e) => [e.title, e.organization, e.bullets.length])).toEqual([
      ["Platform Engineer", "Example Freight Co", 5],
      ["Software Engineer", "Sample Grocers Ltd", 5],
      ["Data Analyst", "Demo Analytics Labs", 5],
    ]);
    expect(resume.projects.map((p) => p.title)).toEqual([
      "Toy Compiler",
      "Fake Weather Station",
      "Sandbox Chess Engine",
    ]);
    expect(resume.education[0]?.score).toEqual({ raw: "GPA: 3.6/4.0", value: 3.6, outOf: 4 });
    // Name and last skills line sit within ~24 pt of the page edges.
    expect(resume.name).toBe("Riley Placeholder");
    expect(resume.skills.groups.at(-1)?.label).toBe("Frameworks");
  });

  it("word_bullets: experience entry, bullet-font markers stripped", async () => {
    const { resume } = await parseFixture("word_bullets.pdf");
    expect(resume.experience.map((e) => [e.title, e.organization, e.start, e.end])).toEqual([
      ["Operations Analyst", "Placeholder Logistics Inc", "2020-02", "present"],
    ]);
    expect(resume.experience[0]?.bullets).toEqual([
      "Reconciled fictional shipping manifests every week.",
      "Automated a pretend report with a spreadsheet macro.",
    ]);
    expect(resume.skills.all).toEqual(["Excel", "SQL", "Tableau", "Process mapping"]);
  });
});

describe("warnings for missing fields", () => {
  it("links.pdf has no experience section", async () => {
    const doc = await parseFixture("links.pdf");
    expect(codes(doc)).toEqual(["no_experience_section"]);
  });

  it("blank.pdf only warns no_text", async () => {
    const doc = await parseFixture("blank.pdf");
    expect(codes(doc)).toEqual(["no_text"]);
    expect(doc.resume.name).toBeNull();
    expect(doc.resume.experience).toEqual([]);
  });
});
