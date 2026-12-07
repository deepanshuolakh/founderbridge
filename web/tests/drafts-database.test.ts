import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { createDatabaseClient } from "../src/lib/db/client";
import { appRoot } from "../src/lib/db/config";
import { prepareDatabaseFile } from "../src/lib/db/prepare";
import { loadStartupDataset } from "../src/lib/startups/dataset";
import { seedStartups } from "../src/lib/startups/seed";
import { createProfileRepository } from "../src/lib/profile/repository";
import { createDraftRepository } from "../src/lib/drafts/repository";
import { createDraftHandlers } from "../src/lib/drafts/http";
import { defaultPlan } from "../src/lib/drafts/plan";
import { draftResponseSchema } from "../src/lib/drafts/schema";
let directory: string,
  client: ReturnType<typeof createDatabaseClient>,
  repository: ReturnType<typeof createDraftRepository>;
const now = () => new Date("2026-12-06T12:00:00Z");
const profile = {
  name: "Test learner",
  email: "private@example.com",
  headline: "",
  location: "",
  bio: "",
  targetRole: "Engineering intern",
  workMode: "REMOTE",
  skills: ["TypeScript"],
  interests: ["Game development"],
  preferredSectors: [],
  preferredLocations: [],
  education: [{ institution: "IIT Delhi", degree: "", fieldOfStudy: "" }],
  experience: [],
  projects: [],
};
const founderId = "drdroid-dipesh-mittal";
const input = (revision: number) => ({
  requestId: randomUUID(),
  founderId,
  expectedProfileRevision: revision,
  mode: "EVIDENCE",
  tone: "PROFESSIONAL",
});
let savedId: string;
const request = (body: unknown, extra: HeadersInit = {}) =>
  new Request("http://localhost:3000/api/drafts", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
      ...extra,
    },
    body: JSON.stringify(body),
  });
before(async () => {
  directory = await mkdtemp(join(tmpdir(), "proofr-drafts-test-"));
  const url = `file:${join(directory, "test.db")}`;
  await prepareDatabaseFile(url);
  execFileSync(
    process.execPath,
    [
      resolve(appRoot, "node_modules/prisma/build/index.js"),
      "migrate",
      "deploy",
    ],
    { cwd: appRoot, env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" },
  );
  client = createDatabaseClient(url);
  await seedStartups(client, await loadStartupDataset());
  repository = createDraftRepository(client, { clock: now });
});
after(async () => {
  if (client) await client.$disconnect();
  if (directory) await rm(directory, { recursive: true, force: true });
});
test("generation requires a saved profile and rejects held founders and stale profile revisions", async () => {
  await assert.rejects(repository.generate(input(1)), (error: unknown) =>
    Boolean(
      error &&
      typeof error === "object" &&
      "status" in error &&
      error.status === 422,
    ),
  );
  await createProfileRepository(client).save({
    ...profile,
    expectedRevision: null,
  });
  await assert.rejects(
    repository.generate({ ...input(1), founderId: "redapto-anirudh-pupneja" }),
  );
  await assert.rejects(repository.generate(input(999)));
  assert.equal(await client.emailDraft.count(), 0);
});
test("generation persists immutable context and survives a fresh database connection", async () => {
  const draft = await repository.generate(input(1));
  savedId = draft.id;
  assert.equal(draft.contextStatus, "CURRENT");
  assert.equal(draft.generator, "EVIDENCE_TEMPLATE");
  assert.equal(draft.model, null);
  assert.ok(draft.body.includes("IIT Delhi"));
  assert.ok(!JSON.stringify(draft.snapshot).includes("private@example.com"));
  assert.equal(draftResponseSchema.safeParse({ draft }).success, true);
  const other = createDatabaseClient(`file:${join(directory, "test.db")}`);
  try {
    assert.deepEqual(
      await createDraftRepository(other, { clock: now }).get(savedId),
      draft,
    );
  } finally {
    await other.$disconnect();
  }
});
test("edits survive reload without changing the original suggestion or evidence snapshot", async () => {
  const before = (await repository.get(savedId))!;
  const changed = await repository.save(savedId, {
    subject: "My edited subject",
    body: before.body + "\n\nA personal closing.",
    expectedRevision: before.revision,
  });
  assert.equal(changed.revision, 2);
  assert.equal(changed.edited, true);
  assert.equal(changed.generatedSubject, before.generatedSubject);
  assert.deepEqual(changed.snapshot, before.snapshot);
  assert.equal((await repository.get(savedId))?.subject, "My edited subject");
  await assert.rejects(
    repository.save(savedId, {
      subject: "Stale",
      body: "Stale",
      expectedRevision: 1,
    }),
  );
});
test("idempotent retries and regeneration preserve saved edits", async () => {
  const firstInput = input(1),
    first = await repository.generate(firstInput);
  const edit = await repository.save(first.id, {
    subject: "Keep my edit",
    body: first.body,
    expectedRevision: 1,
  });
  assert.equal((await repository.generate(firstInput)).subject, edit.subject);
  const another = await repository.generate(input(1));
  assert.notEqual(another.id, first.id);
  assert.equal((await repository.get(first.id))?.subject, "Keep my edit");
  await assert.rejects(repository.generate({ ...firstInput, tone: "WARM" }));
});
test("profile and evidence changes mark older drafts without rewriting them", async () => {
  const original = (await repository.get(savedId))!,
    profiles = createProfileRepository(client),
    current = (await profiles.get())!;
  await profiles.save({
    ...current.data,
    targetRole: "Backend intern",
    expectedRevision: current.revision,
  });
  const changed = (await repository.get(savedId))!;
  assert.equal(changed.contextStatus, "PROFILE_CHANGED");
  assert.equal(changed.body, original.body);
  assert.deepEqual(changed.snapshot, original.snapshot);
  const latest = await repository.generate(
    input(changed.currentProfileRevision!),
  );
  const fact = await client.founderFact.findFirstOrThrow({
    where: { founderId, kind: "EDUCATION" },
  });
  try {
    await client.founderFact.update({
      where: { id: fact.id },
      data: { detail: fact.detail + " Updated source context." },
    });
    assert.equal(
      (await repository.get(latest.id))?.contextStatus,
      "EVIDENCE_CHANGED",
    );
  } finally {
    await client.founderFact.update({
      where: { id: fact.id },
      data: { detail: fact.detail },
    });
  }
});
test("held founder retains historical drafts but cannot receive new generation", async () => {
  const company = await client.startup.findUniqueOrThrow({
    where: { slug: "drdroid" },
  });
  try {
    await client.startup.update({
      where: { slug: company.slug },
      data: { reviewStatus: "REVIEW_REQUIRED", reviewReason: "Test hold" },
    });
    const draft = (await repository.get(savedId))!;
    assert.ok(
      ["PROFILE_CHANGED", "FOUNDER_UNAVAILABLE"].includes(draft.contextStatus),
    );
    await assert.rejects(
      repository.generate(input(draft.currentProfileRevision!)),
    );
  } finally {
    await client.startup.update({
      where: { slug: company.slug },
      data: {
        reviewStatus: company.reviewStatus,
        reviewReason: company.reviewReason,
      },
    });
  }
});
test("local AI plan is validated and profile changes during inference prevent persistence", async () => {
  const profiles = createProfileRepository(client),
    current = (await profiles.get())!;
  const count = await client.emailDraft.count();
  const racing = createDraftRepository(client, {
    clock: now,
    planner: async (p, m) => {
      await profiles.save({
        ...current.data,
        headline: "Changed during inference",
        expectedRevision: current.revision,
      });
      return {
        plan: defaultPlan(p, m),
        generator: "OLLAMA_PLAN",
        generatorVersion: "test",
        model: "qwen3:4b-instruct",
        modelDigest: "digest",
      };
    },
  });
  await assert.rejects(
    racing.generate({ ...input(current.revision), mode: "LOCAL_AI" }),
  );
  assert.equal(await client.emailDraft.count(), count);
  const stable = createDraftRepository(client, {
    clock: now,
    planner: async (p, m) => ({
      plan: defaultPlan(p, m),
      generator: "OLLAMA_PLAN",
      generatorVersion: "test",
      model: "qwen3:4b-instruct",
      modelDigest: "digest",
    }),
  });
  const next = (await profiles.get())!;
  assert.equal(
    (await stable.generate({ ...input(next.revision), mode: "LOCAL_AI" }))
      .modelDigest,
    "digest",
  );
});
test("two tabs cannot silently overwrite one saved revision", async () => {
  const current = (await repository.get(savedId))!;
  const results = await Promise.allSettled(
    ["First edit", "Second edit"].map((subject) =>
      repository.save(savedId, {
        subject,
        body: current.body,
        expectedRevision: current.revision,
      }),
    ),
  );
  assert.equal(
    results.filter((result) => result.status === "fulfilled").length,
    1,
  );
  assert.equal(
    results.filter((result) => result.status === "rejected").length,
    1,
  );
});
test("HTTP validation protects content and immutable fields and uses private responses", async () => {
  const handlers = createDraftHandlers(repository),
    current = (await createProfileRepository(client).get())!;
  assert.equal(
    (await handlers.POST(request({ ...input(current.revision), snapshot: {} })))
      .status,
    422,
  );
  assert.equal(
    (
      await handlers.POST(
        request(input(current.revision), {
          Origin: "https://untrusted.example",
        }),
      )
    ).status,
    403,
  );
  const get = await handlers.detail(
    new Request("http://localhost:3000/api/drafts"),
    savedId,
  );
  assert.equal(get.status, 200);
  assert.equal(get.headers.get("cache-control"), "private, no-store");
  assert.equal(
    (
      await handlers.detail(
        new Request("http://localhost:3000/api/drafts"),
        "../bad",
      )
    ).status,
    404,
  );
  assert.equal(
    (await handlers.GET(new Request("http://localhost:3000/api/drafts?page=0")))
      .status,
    400,
  );
  const invalid = new Request("http://localhost:3000/api/drafts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal((await handlers.POST(invalid)).status, 400);
  assert.equal(
    (await handlers.POST(request({ content: "x".repeat(33 * 1024) }))).status,
    413,
  );
  assert.equal(
    (
      await handlers.PUT(
        request({ subject: "bad\nsubject", body: "", expectedRevision: 1 }),
        savedId,
      )
    ).status,
    422,
  );
});
test("saved draft listing filters and paginates without changing draft versions", async () => {
  const current = (await createProfileRepository(client).get())!;
  for (let i = 0; i < 8; i++)
    await repository.generate(input(current.revision));
  const first = await repository.list({ founderId, page: 1 }),
    second = await repository.list({ founderId, page: 2 });
  assert.equal(first.items.length, 10);
  assert.ok(second.items.length > 0);
  assert.equal(
    new Set([...first.items, ...second.items].map((item) => item.id)).size,
    first.items.length + second.items.length,
  );
  assert.equal(
    (await repository.list({ founderId: "no-such-founder" })).total,
    0,
  );
});

test("concurrent retries for one generation request create a single saved draft", async () => {
  const current = (await createProfileRepository(client).get())!,
    request = input(current.revision);
  const [first, second] = await Promise.all([
    repository.generate(request),
    repository.generate(request),
  ]);
  assert.equal(first.id, second.id);
  assert.equal(
    await client.emailDraft.count({ where: { id: request.requestId } }),
    1,
  );
});

test("cancelled generation propagates the request signal and does not persist an unfinished draft", async () => {
  const current = (await createProfileRepository(client).get())!;
  const intent = { ...input(current.revision), mode: "LOCAL_AI" };
  let began!: () => void, release!: () => void;
  const started = new Promise<void>((r) => (began = r)),
    gate = new Promise<void>((r) => (release = r));
  let observed: AbortSignal | undefined;
  const cancellable = createDraftRepository(client, {
    clock: now,
    planner: async (p, m, _fetcher, signal) => {
      observed = signal;
      began();
      await gate;
      return {
        plan: defaultPlan(p, m),
        generator: "OLLAMA_PLAN",
        generatorVersion: "test",
        model: "test",
        modelDigest: "test",
      };
    },
  });
  const handlers = createDraftHandlers(cancellable);
  const abort = new AbortController();
  const before = await client.emailDraft.count();
  const pending = handlers.POST(
    new Request("http://localhost:3000/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(intent),
      signal: abort.signal,
    }),
  );
  await started;
  abort.abort();
  release();
  assert.equal((await pending).status, 408);
  assert.equal(observed?.aborted, true);
  assert.equal(await client.emailDraft.count(), before);
  const retry = await handlers.POST(request(intent));
  assert.equal(retry.status, 200);
  const again = await handlers.POST(request(intent));
  assert.equal(again.status, 200);
  assert.equal(await client.emailDraft.count(), before + 1);
});
