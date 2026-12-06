import assert from "node:assert/strict";
import { test } from "node:test";
import { empty, type Draft } from "../src/components/profile/draft";
import {
  defaultCvSelection,
  mergeCvFacts,
  selectedByDefault,
} from "../src/components/profile/cv/merge";
import type { CvFact } from "../src/lib/cv/schema";
const source = {
  id: "p1",
  label: "PDF page 1",
  quote: "Fictional review fixture",
};
const fact = (
  field: CvFact["field"],
  value: CvFact["value"],
  id: string = field,
) => ({ id, field, value, source }) as CvFact;
test("CV merge preserves existing scalars by default and never changes job preferences", () => {
  const current: Draft = {
    ...empty,
    name: "Existing person",
    targetRole: "Backend intern",
    workMode: "REMOTE",
    preferredSectors: ["Developer tools"],
    preferredLocations: "Delhi",
    skills: "C++, Python",
  };
  const name = fact("name", "Aarav Shah"),
    skill = fact("skills", "C");
  assert.equal(selectedByDefault(name, current), false);
  assert.equal(selectedByDefault(skill, current), true);
  const result = mergeCvFacts(current, [
    skill,
    fact("skills", "python", "duplicate"),
  ]);
  assert.equal(result.draft.name, current.name);
  assert.equal(result.draft.skills, "C++, Python, C");
  assert.equal(result.changed, 1);
  assert.equal(result.draft.targetRole, current.targetRole);
  assert.equal(result.draft.workMode, "REMOTE");
  assert.deepEqual(result.draft.preferredSectors, current.preferredSectors);
  assert.equal(result.draft.preferredLocations, "Delhi");
  assert.equal(mergeCvFacts(current, [name]).draft.name, "Aarav Shah");
  assert.equal(current.skills, "C++, Python");
});
test("CV record merging fills blanks, preserves descriptions and avoids duplicates", () => {
  const current: Draft = {
    ...empty,
    education: [
      {
        _key: "old-edu",
        institution: "Example Institute",
        degree: "",
        fieldOfStudy: "Computing",
      },
    ],
    projects: [
      {
        _key: "old-project",
        name: "Campus Board",
        description: "My edited description",
        url: "",
      },
    ],
  };
  const result = mergeCvFacts(current, [
    fact("education", {
      institution: "Example Institute",
      degree: "BTech",
      fieldOfStudy: "Computer Science",
    }),
    fact("projects", {
      name: "Campus Board",
      description: "Extracted description",
      url: "https://example.com/board",
    }),
  ]);
  assert.equal(result.draft.education.length, 1);
  assert.equal(result.draft.education[0].degree, "BTech");
  assert.equal(result.draft.education[0].fieldOfStudy, "Computing");
  assert.equal(result.draft.education[0]._key, "old-edu");
  assert.equal(result.draft.projects[0].description, "My edited description");
  assert.equal(result.draft.projects[0].url, "https://example.com/board");
  assert.equal(current.projects[0].url, "");
  assert.equal(result.warnings.length, 2);
  assert.equal(
    mergeCvFacts(result.draft, [
      fact("projects", {
        name: "Campus Board",
        description: "My edited description",
        url: "https://example.com/board",
      }),
    ]).changed,
    0,
  );
});
test("CV merge blocks capacity overflow and invalid user edits without truncation", () => {
  const current: Draft = {
    ...empty,
    skills: Array.from({ length: 30 }, (_, i) => `Skill ${i}`).join(", "),
    projects: Array.from({ length: 10 }, (_, i) => ({
      _key: `${i}`,
      name: `Project ${i}`,
      description: "",
      url: "",
    })),
  };
  const result = mergeCvFacts(current, [
    fact("skills", "Python"),
    fact("projects", { name: "Another", description: "", url: "" }),
    fact("email", "broken email"),
  ]);
  assert.equal(result.errors.length, 3);
  assert.equal(result.changed, 0);
  assert.equal(result.draft.skills, current.skills);
  assert.equal(result.draft.projects.length, 10);
  assert.equal(
    mergeCvFacts(empty, [fact("skills", "Python, Ruby")]).errors.length,
    1,
  );
});

test("education re-import recognizes degree punctuation and explicit institution aliases", () => {
  const current: Draft = {
    ...empty,
    education: [
      {
        _key: "edu",
        institution: "IIT Delhi",
        degree: "B.Tech.",
        fieldOfStudy: "Computing",
      },
    ],
  };
  const result = mergeCvFacts(current, [
    fact("education", {
      institution: "Indian Institute of Technology Delhi",
      degree: "B.TECH",
      fieldOfStudy: "",
    }),
  ]);
  assert.equal(result.draft.education.length, 1);
  assert.equal(result.draft.education[0].degree, "B.Tech.");
  const different = mergeCvFacts(current, [
    fact("education", {
      institution: "IIT Bombay",
      degree: "B.TECH",
      fieldOfStudy: "",
    }),
  ]);
  assert.equal(different.draft.education.length, 2);
});
test("default selection fits remaining capacity and requires explicit qualification replacement", () => {
  const current: Draft = {
    ...empty,
    skills: Array.from({ length: 29 }, (_, i) => "Skill" + i).join(", "),
  };
  const incoming = [
    fact("skills", "Extra1", "extra1"),
    fact("skills", "Extra2", "extra2"),
  ];
  const defaults = defaultCvSelection(current, incoming);
  assert.deepEqual([...defaults], ["extra1"]);
  assert.equal(
    mergeCvFacts(
      current,
      incoming.filter((f) => defaults.has(f.id)),
    ).errors.length,
    0,
  );
  const qualified = fact("skills", "Shell (basic familiarity)");
  const existing = { ...empty, skills: "Shell" };
  assert.equal(selectedByDefault(qualified, existing), false);
  assert.equal(
    mergeCvFacts(existing, [qualified]).draft.skills,
    "Shell (basic familiarity)",
  );
});

test("explicit skill aliases share identity without losing proficiency qualifiers", () => {
  const existing = { ...empty, skills: "Scikit-learn, C, C++" };
  const incoming = fact("skills", "SK-learn (basic familiarity)");
  assert.equal(selectedByDefault(incoming, existing), false);
  assert.equal(
    mergeCvFacts(existing, [incoming]).draft.skills,
    "SK-learn (basic familiarity), C, C++",
  );
});
