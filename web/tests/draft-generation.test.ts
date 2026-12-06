import assert from "node:assert/strict";
import { test } from "node:test";
import { profileSchema } from "../src/lib/profile/schema";
import { scoreFounder } from "../src/lib/matching/rank";
import type { Candidate } from "../src/lib/matching/schema";
import { generationContext } from "../src/lib/drafts/context";
import { generateEvidenceDraft } from "../src/lib/drafts/generate";
import { defaultPlan, validatePlan } from "../src/lib/drafts/plan";
import {
  ModelUnavailableError,
  modelStatus,
  planWithOllama,
} from "../src/lib/drafts/ollama";
import {
  readEditorRecovery,
  writeEditorRecovery,
  clearEditorRecovery,
} from "../src/components/drafts/editor-recovery";

const profile = profileSchema.parse({
  name: "Test learner",
  email: "private@example.com",
  headline: "",
  location: "",
  bio: "",
  targetRole: "Engineering intern",
  workMode: "ANY",
  skills: ["TypeScript", "React"],
  interests: [],
  preferredSectors: [],
  preferredLocations: [],
  education: [{ institution: "IIT-D", degree: "", fieldOfStudy: "" }],
  experience: [],
  projects: [
    {
      name: "Community map",
      description: "Built a map",
      url: "https://example.com",
    },
  ],
});
const person: Candidate = {
  id: "test-founder",
  name: "Test Founder",
  role: "Founder",
  bio: "",
  sourceNotes: null,
  sourceUrl: "https://example.com/team",
  sourceReviewedAt: "2026-12-05T00:00:00.000Z",
  sources: [],
  facts: [
    {
      id: "education",
      kind: "EDUCATION",
      value: "IIT Delhi",
      detail: "Institution is listed, degree and dates unknown.",
      sourceUrl: "https://example.com/team",
      sourceReviewedAt: "2026-12-05T00:00:00.000Z",
      fresh: true,
    },
  ],
  company: {
    slug: "test",
    name: "Test Company",
    website: "https://example.com",
    city: "Bengaluru",
    location: "Bengaluru, India",
    indiaConnection: "LISTED_LOCATION",
    sector: "Developer tools",
    topics: [],
    summary: "Builds tools",
    selectionReason: "Editorial",
    sourceNotes: null,
    sourceUrl: "https://example.com",
    sourceReviewedAt: "2026-12-05T00:00:00.000Z",
    sources: [],
  },
};
const match = scoreFounder(profile, person);
const prepared = generationContext(
  {
    data: profile,
    revision: 1,
    createdAt: "2026-12-06T00:00:00Z",
    updatedAt: "2026-12-06T00:00:00Z",
  },
  match,
  "test",
);

test("generated introduction is short, factual and preserves exact source-backed overlap", () => {
  const draft = generateEvidenceDraft(
    prepared.context.profile,
    match,
    "PROFESSIONAL",
  );
  assert.match(draft.body, /IIT Delhi/);
  assert.match(draft.body, /IIT-D/);
  assert.match(draft.body, /Community map/);
  assert.ok(draft.body.split(/\s+/).length < 220);
  assert.ok(
    !/graduated|classmate|worked together|you are hiring/i.test(draft.body),
  );
  assert.ok(
    draft.usedFacts.some((fact) =>
      fact.sources.some((source) => source.url === "https://example.com/team"),
    ),
  );
});
test("no overlap produces an introduction without inventing shared background", () => {
  const other = scoreFounder(profile, { ...person, facts: [] });
  const draft = generateEvidenceDraft(prepared.context.profile, other, "WARM");
  assert.equal(
    draft.usedFacts.some((fact) => fact.origin === "SHARED_BACKGROUND"),
    false,
  );
  assert.ok(!draft.body.includes("IIT Delhi"));
});
test("draft context omits email, hashes relevant changes and does not retain mutable references through JSON storage", () => {
  assert.equal("email" in prepared.context.profile, false);
  assert.ok(!JSON.stringify(prepared.context).includes("private@example.com"));
  const changed = generationContext(
    {
      data: { ...profile, targetRole: "Backend developer" },
      revision: 2,
      createdAt: "2026-12-06T00:00:00Z",
      updatedAt: "2026-12-06T00:00:00Z",
    },
    match,
    "test",
  );
  assert.notEqual(changed.hash, prepared.hash);
});
test("a model cannot add unsupported facts, projects or empty evidence selections", () => {
  const base = defaultPlan(prepared.context.profile, match);
  assert.throws(() =>
    validatePlan(
      { ...base, reasonCategories: ["ORGANISATION"] },
      prepared.context.profile,
      match,
    ),
  );
  assert.throws(() =>
    validatePlan({ ...base, projectIndex: 9 }, prepared.context.profile, match),
  );
  assert.throws(() =>
    validatePlan(
      { ...base, reasonCategories: [] },
      prepared.context.profile,
      match,
    ),
  );
  assert.throws(() =>
    validatePlan(
      { ...base, reasonCategories: ["EDUCATION", "EDUCATION"] },
      prepared.context.profile,
      match,
    ),
  );
});
test("AI plans must use shared background when both personal overlap and company fit exist", () => {
  const background = { ...profile, interests: ["Developer tools"] };
  const candidate: Candidate = {
    ...person,
    company: {
      ...person.company,
      topics: ["Developer tools"],
      sources: [{
        url: "https://example.com/product",
        reviewedAt: "2026-12-05T00:00:00.000Z",
        note: "Published product description",
        supports: ["product"],
        kind: "COMPANY",
        fresh: true,
      }],
    },
  };
  const mixed = scoreFounder(background, candidate);
  const plan = defaultPlan(background, mixed);
  assert.ok(mixed.reasons.some((reason) => reason.category === "TOPIC"));
  assert.throws(
    () => validatePlan({ ...plan, reasonCategories: ["TOPIC"] }, background, mixed),
    /omitted available shared background/,
  );
  const accepted = validatePlan(
    { ...plan, reasonCategories: ["EDUCATION", "TOPIC"] }, background, mixed,
  );
  const content = generateEvidenceDraft(background, mixed, "PROFESSIONAL", accepted);
  assert.match(content.body, /IIT Delhi/);
  assert.ok(content.usedFacts.some((fact) => fact.origin === "SHARED_BACKGROUND"));

  // A fit-only founder must remain usable without fabricating personal overlap.
  const fitOnly = scoreFounder(background, { ...candidate, facts: [] });
  const fitPlan = validatePlan(
    { ...plan, reasonCategories: ["TOPIC"] }, background, fitOnly,
  );
  const fitDraft = generateEvidenceDraft(background, fitOnly, "PROFESSIONAL", fitPlan);
  assert.ok(!fitDraft.body.includes("IIT Delhi"));
  assert.ok(!fitDraft.usedFacts.some((fact) => fact.origin === "SHARED_BACKGROUND"));
});
test("model status distinguishes an offline server from missing downloaded weights", async () => {
  const status = await modelStatus((async () =>
    Response.json({ models: [{ name: "another-model", digest: "digest" }] })
  ) as typeof fetch);
  assert.equal(status.available, false);
  assert.equal(status.digest, null);
  assert.match(status.message, /ollama pull qwen3:4b-instruct/);
  const offline = await modelStatus((async () => { throw new Error("offline"); }) as typeof fetch);
  assert.match(offline.message, /npm run ai:serve/);
});
test("local model request contains bounded facts, excludes email and has no remote endpoint or tools", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const plan = defaultPlan(prepared.context.profile, match);
  const fetcher = (async (url, init) => {
    calls.push({ url: String(url), init });
    return calls.length === 1
      ? Response.json({
          models: [{ name: "qwen3:4b-instruct", digest: "localdigest" }],
        })
      : Response.json({
          done: true,
          message: { content: JSON.stringify(plan) },
        });
  }) as typeof fetch;
  const result = await planWithOllama(prepared.context.profile, match, fetcher);
  assert.equal(result.generator, "OLLAMA_PLAN");
  assert.equal(result.modelDigest, "localdigest");
  assert.ok(
    calls.every((call) => call.url.startsWith("http://127.0.0.1:11434/")),
  );
  const payload = JSON.parse(String(calls[1].init?.body));
  assert.equal(payload.stream, false);
  assert.equal(payload.think, false);
  assert.equal(payload.tools, undefined);
  assert.deepEqual(payload.format.properties.projectIndex.enum, [-1, 0]);
  assert.deepEqual(payload.format.properties.reasonCategories.items.enum, ["EDUCATION"]);
  assert.ok(!String(calls[1].init?.body).includes("private@example.com"));
});
test("structured decoding forbids project and connection choices absent from this background", async () => {
  const background = { ...prepared.context.profile, projects: [] };
  const exploratory = scoreFounder({ ...profile, education: [] }, { ...person, facts: [] });
  let payload: { format: { properties: Record<string, { enum?: unknown[]; maxItems?: number }> } };
  const fetcher = (async (url, init) => {
    if (String(url).endsWith("/tags")) return Response.json({
      models: [{ name: "qwen3:4b-instruct", digest: "digest" }],
    });
    payload = JSON.parse(String(init?.body));
    return Response.json({ done: true, message: {
      content: JSON.stringify(defaultPlan(background, exploratory)),
    } });
  }) as typeof fetch;
  await planWithOllama(background, exploratory, fetcher);
  assert.deepEqual(payload!.format.properties.projectIndex.enum, [-1]);
  assert.equal(payload!.format.properties.reasonCategories.maxItems, 0);
});
test("unavailable or invalid model responses fail honestly without labelling a template as AI", async () => {
  const unavailable = (async () => {
    throw new Error("offline");
  }) as typeof fetch;
  assert.equal((await modelStatus(unavailable)).available, false);
  await assert.rejects(
    planWithOllama(prepared.context.profile, match, unavailable),
    ModelUnavailableError,
  );
  let calls = 0;
  const invalid = (async () =>
    ++calls === 1
      ? Response.json({
          models: [{ name: "qwen3:4b-instruct", digest: "digest" }],
        })
      : Response.json({
          done: true,
          message: { content: '{"invented":"fact"}' },
        })) as typeof fetch;
  await assert.rejects(
    planWithOllama(prepared.context.profile, match, invalid),
    ModelUnavailableError,
  );
});
test("editor recovery retains incomplete text and stale revision, and clears only its own key", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  } as Storage;
  storage.setItem("unrelated", "keep");
  writeEditorRecovery(storage, "id", {
    subject: "",
    body: "unfinished",
    revision: 3,
  });
  assert.deepEqual(readEditorRecovery(storage, "id"), {
    subject: "",
    body: "unfinished",
    revision: 3,
  });
  clearEditorRecovery(storage, "id");
  assert.equal(readEditorRecovery(storage, "id"), null);
  assert.equal(storage.getItem("unrelated"), "keep");
});
