import assert from "node:assert/strict";
import { test } from "node:test";
import { explicitCvSkills } from "../src/lib/cv/skills";
import type { ParsedCv } from "../src/lib/cv/schema";
const document = (text: string): ParsedCv => ({
  format: "PDF",
  pages: 1,
  warnings: [],
  blocks: [{ id: "p1", label: "PDF page 1", text }],
});
test("explicit skill lists preserve punctuation, markers and original source IDs", () => {
  const result = explicitCvSkills(
    document(
      "Languages: C | C++ | Shell*\nLibraries & Framework: Framework.js | Matrix*\nTools & Softwares: Git | Editor\nSkills: C++, Python",
    ),
  );
  assert.deepEqual(
    result.skills.map((s) => s.value),
    [
      "C",
      "C++",
      "Shell*",
      "Framework.js",
      "Matrix*",
      "Git",
      "Editor",
      "Python",
    ],
  );
  assert.ok(
    result.skills.every((s) => s.quote === s.value && s.sourceId === "p1"),
  );
  assert.equal(result.omitted, 0);
});
test("coursework, prose and incidental technology mentions never become explicit skills", () => {
  const result = explicitCvSkills(
    document(
      "Coursework: Algorithms | Linear Algebra\nProject: Built a Rust interpreter\nSkills: Built an app. It serves students.\nOrganization: Cloud Tools",
    ),
  );
  assert.equal(result.skills.length, 0);
});
test("explicit skill capacity is reported and duplicate values do not consume it", () => {
  const result = explicitCvSkills(
    document(
      "Skills: " +
        Array.from({ length: 32 }, (_, i) => "Tool" + i).join(" | ") +
        " | Tool1",
    ),
  );
  assert.equal(result.skills.length, 30);
  assert.equal(result.omitted, 2);
});
