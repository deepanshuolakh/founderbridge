import assert from "node:assert/strict";
import { test } from "node:test";
import { empty, payload, toDraft } from "../src/components/profile/draft";
import {
  profileGuidance,
  profileFieldLabel,
} from "../src/components/profile/guidance";
import {
  clearRecovery,
  readRecovery,
  writeRecovery,
  type DraftStorage,
} from "../src/components/profile/recovery";
import { profileSchema } from "../src/lib/profile/schema";

function memoryStorage() {
  const values = new Map<string, string>();
  const storage: DraftStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => {
      values.set(key, value);
    },
    removeItem: (key) => {
      values.delete(key);
    },
  };
  return { values, storage };
}
const draft = {
  ...empty,
  name: "Test learner",
  skills: "React, TypeScript",
  targetRole: "Engineering intern",
  projects: [
    {
      _key: "project-one",
      name: "Unfinished project",
      description: "Still editing",
      url: "unfinished link",
    },
  ],
};

test("refresh recovery retains incomplete fields and the original saved revision", () => {
  const { storage } = memoryStorage();
  assert.equal(readRecovery(storage), null);
  writeRecovery(storage, draft, 3);
  const recovered = readRecovery(storage)!;
  assert.deepEqual(recovered.draft, draft);
  assert.equal(recovered.baseRevision, 3);
  assert.equal(
    profileSchema.safeParse(payload(recovered.draft)).success,
    false,
  );
});
test("new-profile drafts retain a null revision and separate tabs stay independent", () => {
  const first = memoryStorage(),
    second = memoryStorage();
  writeRecovery(first.storage, draft, null);
  writeRecovery(second.storage, { ...draft, name: "Other learner" }, 5);
  assert.equal(readRecovery(first.storage)?.baseRevision, null);
  assert.equal(readRecovery(first.storage)?.draft.name, "Test learner");
  assert.equal(readRecovery(second.storage)?.draft.name, "Other learner");
});
test("corrupt, incompatible and oversized browser drafts cannot enter the editor", () => {
  const { values, storage } = memoryStorage();
  writeRecovery(storage, draft, 1);
  const key = [...values.keys()][0];
  const good = JSON.parse(values.get(key)!);
  for (const raw of [
    "{",
    JSON.stringify({ ...good, version: 9 }),
    JSON.stringify({ ...good, baseRevision: -1 }),
    JSON.stringify({ ...good, draft: { ...draft, name: 25 } }),
    JSON.stringify({ ...good, draft: { ...draft, unexpected: true } }),
    JSON.stringify({
      ...good,
      draft: { ...draft, projects: Array(11).fill(draft.projects[0]) },
    }),
    "x".repeat(256 * 1024 + 1),
  ]) {
    values.set(key, raw);
    assert.equal(readRecovery(storage), null);
  }
});
test("clearing a recovery draft leaves unrelated browser data untouched", () => {
  const { values, storage } = memoryStorage();
  storage.setItem("unrelated", "keep");
  writeRecovery(storage, draft, null);
  clearRecovery(storage);
  assert.equal(readRecovery(storage), null);
  assert.deepEqual([...values], [["unrelated", "keep"]]);
});
test("storage failures remain explicit rather than pretending recovery succeeded", () => {
  const storage: DraftStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
  assert.throws(() => readRecovery(storage), /blocked/);
  assert.throws(() => writeRecovery(storage, draft, null), /quota/);
  assert.throws(() => clearRecovery(storage), /blocked/);
});
test("editor conversion preserves facts, strips UI keys and regenerates stable row identities", () => {
  const data = profileSchema.parse({
    ...payload(draft),
    projects: [
      { name: "Map", description: "Built a map", url: "https://example.com" },
    ],
    education: [
      { institution: "Example College", degree: "B.Tech", fieldOfStudy: "CS" },
    ],
  });
  const first = toDraft(data),
    second = toDraft(data);
  assert.deepEqual(profileSchema.parse(payload(first)), data);
  assert.notEqual(first.education[0]._key, second.education[0]._key);
  assert.equal("_key" in payload(first).education[0], false);
});
test("guidance prioritises required inputs without making optional background compulsory", () => {
  assert.deepEqual(
    profileGuidance(empty).map((tip) => tip.target),
    ["name", "skills", "targetRole"],
  );
  const minimal = {
    ...empty,
    name: "Test learner",
    skills: "React",
    targetRole: "Developer",
  };
  assert.equal(profileSchema.safeParse(payload(minimal)).success, true);
  assert.ok(
    profileGuidance(minimal).every((tip) => tip.text.startsWith("Optional:")),
  );
});
test("field errors use readable names and one-based entry numbers", () => {
  assert.equal(profileFieldLabel("projects.0.url"), "Projects 1: Project link");
  assert.equal(
    profileFieldLabel("education.1.institution"),
    "Education 2: Institution",
  );
  assert.equal(profileFieldLabel("targetRole"), "Desired role");
});

test("placeholder-link guidance preserves loaded data and avoids lookalike domains", () => {
  const current = {
    ...draft,
    projects: [
      {
        _key: "placeholder",
        name: "Test project",
        description: "Built a tool",
        url: "https://example.com/demo",
      },
    ],
  };
  const warning = profileGuidance(current).find(
    (tip) => tip.target === "projects.0.url",
  );
  assert.ok(warning);
  assert.match(warning.text, /example-domain/);
  assert.equal(current.projects[0].url, "https://example.com/demo");
  assert.equal(
    profileGuidance({
      ...current,
      projects: [
        {
          ...current.projects[0],
          url: "https://example.com.real-project.test/demo",
        },
      ],
    }).some((tip) => tip.target === "projects.0.url"),
    false,
  );
});
