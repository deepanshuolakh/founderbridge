import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { before, after, test } from "node:test";
import { createDatabaseClient } from "../src/lib/db/client";
import { prepareDatabaseFile } from "../src/lib/db/prepare";
import { seedStartups } from "../src/lib/startups/seed";
import { loadStartupDataset } from "../src/lib/startups/dataset";
import { createProfileRepository } from "../src/lib/profile/repository";
import { createDraftRepository } from "../src/lib/drafts/repository";
import { createOutreachRepository } from "../src/lib/outreach/repository";
import { createWorkspaceRepository } from "../src/lib/workspace/repository";
import { createWorkspaceHandler } from "../src/lib/workspace/http";
import { workspaceNextAction } from "../src/lib/workspace/progress";
import { prepareEnvironment } from "../src/lib/setup/environment";
let directory: string,
  client: ReturnType<typeof createDatabaseClient>,
  attemptId: string;
let currentTime = new Date("2026-12-06T15:00:00Z");
const clock = () => currentTime;
const repository = () => createWorkspaceRepository(client, clock);
before(async () => {
  directory = await mkdtemp(join(tmpdir(), "proofr-workspace-test-"));
  const url = `file:${join(directory, "test.db")}`;
  await prepareDatabaseFile(url);
  execFileSync(
    process.execPath,
    [resolve("node_modules/prisma/build/index.js"), "migrate", "deploy"],
    { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" },
  );
  client = createDatabaseClient(url);
  await seedStartups(client, await loadStartupDataset());
});
after(async () => {
  await client?.$disconnect();
  if (directory) await rm(directory, { recursive: true, force: true });
});

test("an empty personal workspace shows the real catalog and no fictional progress", async () => {
  const data = await repository().get();
  assert.equal(data.profile, null);
  assert.deepEqual(data.catalog, {
    companies: 26,
    founders: 39,
    facts: 89,
    eligible: 35,
    withheld: 4,
    sharedMatches: 0,
    identityOnly: 4,
  });
  assert.equal(data.drafts.total, 0);
  assert.equal(data.drafts.current, 0);
  assert.equal(data.drafts.needsReview, 0);
  assert.deepEqual(data.drafts.recent, []);
  assert.equal(data.tests.total, 0);
  assert.equal(data.tests.inboxConfirmed, 0);
});
test("live progress separates SMTP acceptance from manual receipt and returns bounded private summaries", async () => {
  await createProfileRepository(client).save({
    name: "QA learner",
    email: "private@example.com",
    headline: "",
    location: "",
    bio: "PRIVATE_BIO_DO_NOT_RETURN",
    targetRole: "Engineering intern",
    workMode: "ANY",
    skills: ["TypeScript"],
    interests: [],
    preferredSectors: [],
    preferredLocations: [],
    education: [{ institution: "IIT Delhi", degree: "", fieldOfStudy: "" }],
    experience: [],
    projects: [],
    expectedRevision: null,
  });
  const drafts = createDraftRepository(client, { clock });
  let draftId = "";
  for (let i = 0; i < 4; i++)
    draftId = (
      await drafts.generate({
        requestId: randomUUID(),
        founderId: "drdroid-dipesh-mittal",
        expectedProfileRevision: 1,
        mode: "EVIDENCE",
      })
    ).id;
  const outreach = createOutreachRepository(client, {
    clock,
    config: () => ({
      user: "fake-test@example.invalid",
      password: "abcdefghijklmnop",
    }),
    sender: async () => ({ status: "ACCEPTED", errorCode: null }),
  });
  const attempt = await outreach.send(draftId, {
    requestId: randomUUID(),
    expectedDraftRevision: 1,
    expectedRecipient: "fake-test@example.invalid",
    reviewed: true,
  });
  attemptId = attempt.id;
  let data = await repository().get();
  assert.equal(data.profile?.name, "QA learner");
  assert.equal(data.catalog.sharedMatches, 2);
  assert.equal(data.drafts.total, 4);
  assert.equal(data.drafts.current, 4);
  assert.equal(data.drafts.needsReview, 0);
  assert.equal(data.drafts.recent.length, 3);
  assert.equal(data.tests.accepted, 1);
  assert.equal(data.tests.inboxConfirmed, 0);
  await outreach.update(attempt.id, {
    expectedRevision: attempt.revision,
    outcome: "INBOX_CONFIRMED",
    notes: "PRIVATE_NOTE_DO_NOT_RETURN",
  });
  data = await repository().get();
  assert.equal(data.tests.inboxConfirmed, 1);
  const json = JSON.stringify(data);
  for (const hidden of [
    "private@example.com",
    "PRIVATE_BIO_DO_NOT_RETURN",
    "PRIVATE_NOTE_DO_NOT_RETURN",
    "fake-test@example.invalid",
    "abcdefghijklmnop",
    "--- Reviewed draft ---",
  ])
    assert.ok(!json.includes(hidden), hidden);
});
test("overview uses the same interrupted-send and source-hold rules as the tracker and matching", async () => {
  await client.sendAttempt.update({
    where: { id: attemptId },
    data: { status: "SENDING", finishedAt: null, outcome: "NOT_RECORDED" },
  });
  currentTime = new Date(currentTime.getTime() + 121000);
  await client.startup.update({
    where: { slug: "drdroid" },
    data: {
      reviewStatus: "REVIEW_REQUIRED",
      reviewReason: "QA source review hold",
    },
  });
  const data = await repository().get();
  assert.equal(data.tests.accepted, 0);
  assert.equal(data.tests.sending, 0);
  assert.equal(data.tests.unknown, 1);
  assert.equal(data.tests.recent[0].status, "UNKNOWN");
  assert.equal(data.catalog.eligible, 33);
  assert.equal(data.catalog.withheld, 6);
  assert.equal(data.catalog.sharedMatches, 0);
  assert.equal(data.drafts.current, 0);
  assert.equal(data.drafts.needsReview, data.drafts.total);
  assert.ok(
    data.drafts.recent.every(
      (draft) => draft.contextStatus === "FOUNDER_UNAVAILABLE",
    ),
  );
  assert.equal(
    workspaceNextAction(data).label,
    "Create an updated introduction",
  );
});
test("workspace summaries stay local/private and unexpected errors do not leak details", async () => {
  const handler = createWorkspaceHandler(repository());
  const response = await handler(
    new Request("http://localhost:3000/api/workspace"),
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(
    (
      await handler(
        new Request("http://localhost:3000/api/workspace", {
          headers: { Origin: "https://evil.example" },
        }),
      )
    ).status,
    403,
  );
  assert.equal(
    (await handler(new Request("http://example.com/api/workspace"))).status,
    403,
  );
  const broken = createWorkspaceHandler({
    get: async () => {
      throw new Error("secret database credentials");
    },
  });
  const failure = await broken(
    new Request("http://localhost:3000/api/workspace"),
  );
  assert.equal(failure.status, 500);
  assert.ok(!(await failure.text()).includes("secret database credentials"));
});
test("setup creates a private environment once and never overwrites existing credentials", async () => {
  const folder = await mkdtemp(join(tmpdir(), "proofr-setup-test-"));
  try {
    await writeFile(
      join(folder, ".env.example"),
      'DATABASE_URL="file:./prisma/dev.db"\nGMAIL_USER=""\n',
    );
    assert.equal((await prepareEnvironment(folder)).created, true);
    assert.equal((await stat(join(folder, ".env"))).mode & 0o777, 0o600);
    const privateSettings =
      'GMAIL_USER="existing@example.invalid"\nGMAIL_APP_PASSWORD="keep-this-private-value"\n';
    await writeFile(join(folder, ".env"), privateSettings);
    assert.equal((await prepareEnvironment(folder)).created, false);
    assert.equal(await readFile(join(folder, ".env"), "utf8"), privateSettings);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("profile and evidence changes revoke readiness without erasing past inbox confirmation", async () => {
  await client.startup.update({
    where: { slug: "drdroid" },
    data: { reviewStatus: "READY", reviewReason: null },
  });
  const profiles = createProfileRepository(client);
  const profile = (await profiles.get())!;
  const draft = await createDraftRepository(client, { clock }).generate({
    requestId: randomUUID(),
    founderId: "drdroid-dipesh-mittal",
    expectedProfileRevision: profile.revision,
    mode: "EVIDENCE",
  });
  let data = await repository().get();
  assert.ok(data.drafts.current > 0);
  await profiles.save({
    ...profile.data,
    headline: "Changed background",
    expectedRevision: profile.revision,
  });
  data = await repository().get();
  assert.equal(data.drafts.current, 0);
  assert.equal(data.drafts.needsReview, data.drafts.total);
  assert.equal(workspaceNextAction(data).href, "/matches");
  const current = (await profiles.get())!;
  currentTime = new Date(currentTime.getTime() + 1000);
  await createDraftRepository(client, { clock }).generate({
    requestId: randomUUID(),
    founderId: "drdroid-dipesh-mittal",
    expectedProfileRevision: current.revision,
    mode: "EVIDENCE",
  });
  data = await repository().get();
  assert.equal(data.drafts.current, 1);
  const fact = await client.founderFact.findFirstOrThrow({
    where: { founderId: "drdroid-dipesh-mittal" },
  });
  await client.founderFact.update({
    where: { id: fact.id },
    data: { detail: fact.detail + " Reviewed update." },
  });
  data = await repository().get();
  assert.equal(data.drafts.current, 0);
  assert.equal(data.drafts.recent[0].contextStatus, "EVIDENCE_CHANGED");
  assert.ok(await client.emailDraft.findUnique({ where: { id: draft.id } }));
  const history = { ...data, tests: { ...data.tests, inboxConfirmed: 1 } };
  assert.equal(
    workspaceNextAction(history).label,
    "Create an updated introduction",
  );
});
