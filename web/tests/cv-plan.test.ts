import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cvPlanSchema,
  cvSourceLines,
  materializeCvPlan,
  type CvPlan,
} from "../src/lib/cv/plan";
import { groundCv } from "../src/lib/cv/model";
import type { ParsedCv } from "../src/lib/cv/schema";
const text =
  "Sample Learner | TEST000\nB.Tech in Computer Science\nEDUCATION\nB.TECH Example Institute\nPROJECTS\nQueue Studio | Course project\n• Built a typed simulator.\nPOSITIONS OF RESPONSIBILITY\nCoordinator | Example Society\n• Organized a programming event.\nSkills: Python";
const doc: ParsedCv = {
  format: "PDF",
  pages: 1,
  warnings: [],
  blocks: [{ id: "p1", label: "PDF page 1", text }],
};
const blank: CvPlan = {
  name: null,
  email: null,
  headline: null,
  location: null,
  bio: null,
  skills: [],
  interests: [],
  education: [],
  experience: [],
  projects: [],
};
const ref = (value: string, line: number) => ({ value, lineId: `p1:l${line}` });
test("source-line planning reconstructs literal education, project and leadership evidence", () => {
  const planned: CvPlan = {
    ...blank,
    name: ref("Sample Learner | TEST000", 1),
    education: [
      {
        institution: ref("Example Institute", 4),
        degree: ref("B.TECH", 4),
        fieldOfStudy: ref("Computer Science", 2),
      },
    ],
    projects: [
      {
        name: ref("Queue Studio", 6),
        description: { startLineId: "p1:l7", endLineId: "p1:l7" },
        url: null,
      },
    ],
    experience: [
      {
        company: ref("Example Society", 9),
        title: ref("Coordinator", 9),
        description: { startLineId: "p1:l10", endLineId: "p1:l10" },
      },
    ],
  };
  const materialized = materializeCvPlan(planned, doc);
  const result = groundCv(materialized.output, doc);
  assert.equal(materialized.omitted, 0);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.facts[0].value, "Sample Learner");
  const edu = result.facts.find((f) => f.field === "education")!;
  assert.equal(
    edu.field === "education" && edu.value.fieldOfStudy,
    "Computer Science",
  );
  assert.ok(doc.blocks[0].text.includes(edu.source.quote));
  assert.equal(
    result.facts.find((f) => f.field === "projects")?.value.description,
    "Built a typed simulator.",
  );
  assert.equal(
    result.facts.find((f) => f.field === "experience")?.value.description,
    "Organized a programming event.",
  );
});
test("unknown optional facts remain empty and unverified references cannot invent records", () => {
  const good = materializeCvPlan(blank, doc);
  assert.equal(good.omitted, 0);
  const bad = materializeCvPlan(
    {
      ...blank,
      education: [
        {
          institution: ref("Invented Institute", 4),
          degree: null,
          fieldOfStudy: null,
        },
      ],
      projects: [
        {
          name: ref("Queue Studio", 6),
          description: { startLineId: "p1:l999", endLineId: "p1:l999" },
          url: null,
        },
      ],
    },
    doc,
  );
  assert.equal(bad.output.education.length, 0);
  assert.equal(bad.output.projects[0].description, "");
  assert.ok(bad.omitted >= 2);
});
test("date strings, reversed spans, cross-source spans and oversized excerpts are blocked", () => {
  assert.equal(
    cvPlanSchema.safeParse({
      ...blank,
      bio: { startLineId: "May2026", endLineId: "Present" },
    }).success,
    false,
  );
  const result = materializeCvPlan(
    {
      ...blank,
      projects: [
        {
          name: ref("Queue Studio", 6),
          description: { startLineId: "p1:l10", endLineId: "p1:l7" },
          url: null,
        },
      ],
    },
    doc,
  );
  assert.equal(result.output.projects[0].description, "");
  const cross = {
    ...doc,
    blocks: [
      ...doc.blocks,
      { id: "p2", label: "PDF page 2", text: "Other text" },
    ],
  };
  const rejected = materializeCvPlan(
    {
      ...blank,
      projects: [
        {
          name: ref("Queue Studio", 6),
          description: { startLineId: "p1:l7", endLineId: "p2:l1" },
          url: null,
        },
      ],
    },
    cross,
  );
  assert.equal(rejected.output.projects[0].description, "");
  const long = {
    ...doc,
    blocks: [
      { id: "p1", label: "PDF page 1", text: "Project\n" + "x".repeat(501) },
    ],
  };
  const bounded = materializeCvPlan(
    {
      ...blank,
      projects: [
        {
          name: ref("Project", 1),
          description: { startLineId: "p1:l2", endLineId: "p1:l2" },
          url: null,
        },
      ],
    },
    long,
  );
  assert.equal(bounded.output.projects[0].description, "");
});
test("identity headers cannot become a summary and source lines retain stable offsets", () => {
  const result = materializeCvPlan(
    { ...blank, bio: { startLineId: "p1:l1", endLineId: "p1:l2" } },
    doc,
  );
  assert.equal(result.output.bio, null);
  const lines = cvSourceLines(doc);
  assert.equal(
    doc.blocks[0].text.slice(lines[6].start, lines[6].end),
    lines[6].text,
  );
});

test("broad description ranges keep a complete bullet and exclude the next record header", () => {
  const first = "Built a queue simulator with typed rules.";
  const text =
    "Project One\n• " +
    first +
    "\n• " +
    "x".repeat(300) +
    "\nProject Two\n• Other work.";
  const input: ParsedCv = {
    ...doc,
    blocks: [{ id: "p1", label: "PDF page 1", text }],
  };
  const result = materializeCvPlan(
    {
      ...blank,
      projects: [
        {
          name: ref("Project One", 1),
          description: { startLineId: "p1:l2", endLineId: "p1:l4" },
          url: null,
        },
        {
          name: ref("Project Two", 4),
          description: { startLineId: "p1:l4", endLineId: "p1:l5" },
          url: null,
        },
      ],
    },
    input,
  );
  assert.equal(result.output.projects[0].description, first);
  assert.equal(result.output.projects[1].description, "Other work.");
  assert.equal(result.omitted, 0);
});
test("a printed degree and subject are split without expanding an abbreviation", () => {
  const input: ParsedCv = {
    ...doc,
    blocks: [
      {
        id: "p1",
        label: "PDF page 1",
        text: "B.Tech.(Hons.) in Computing\nExample Institute",
      },
    ],
  };
  const result = materializeCvPlan(
    {
      ...blank,
      education: [
        {
          institution: ref("Example Institute", 2),
          degree: ref("B.Tech.(Hons.) in Computing", 1),
          fieldOfStudy: null,
        },
      ],
    },
    input,
  );
  assert.equal(result.output.education[0].degree, "B.Tech.(Hons.)");
  assert.equal(result.output.education[0].fieldOfStudy, "Computing");
  assert.equal(result.omitted, 0);
});
