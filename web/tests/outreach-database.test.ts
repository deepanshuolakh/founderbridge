import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeEach, afterEach, test } from "node:test";
import { createDatabaseClient } from "../src/lib/db/client";
import { appRoot } from "../src/lib/db/config";
import { prepareDatabaseFile } from "../src/lib/db/prepare";
import { seedStartups } from "../src/lib/startups/seed";
import { loadStartupDataset } from "../src/lib/startups/dataset";
import { createProfileRepository } from "../src/lib/profile/repository";
import { createDraftRepository } from "../src/lib/drafts/repository";
import {
  createOutreachRepository,
  OutreachError,
} from "../src/lib/outreach/repository";
import { createOutreachHandlers } from "../src/lib/outreach/http";
import { attemptResponseSchema } from "../src/lib/outreach/schema";
import type { MailSender } from "../src/lib/outreach/mail";
import { MailSetupError } from "../src/lib/outreach/config";

let directory: string,
  client: ReturnType<typeof createDatabaseClient>,
  draftId: string;
let time: Date, sends: number, sender: MailSender;
const clock = () => time;
const config = () => ({
  user: "test-inbox@gmail.com",
  password: "abcdefghijklmnop",
});
const input = () => ({
  requestId: randomUUID(),
  expectedDraftRevision: 1,
  expectedRecipient: config().user,
  reviewed: true,
});
const repo = () => createOutreachRepository(client, { clock, config, sender });
const isStatus = (status: number) => (e: unknown) =>
  e instanceof OutreachError && e.status === status;
const profile = {
  name: "Test learner",
  email: "private@example.com",
  headline: "",
  location: "",
  bio: "",
  targetRole: "Engineering intern",
  workMode: "ANY",
  skills: ["TypeScript"],
  interests: [],
  preferredSectors: [],
  preferredLocations: [],
  education: [{ institution: "IIT Delhi", degree: "", fieldOfStudy: "" }],
  experience: [],
  projects: [],
};
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "proofr-outreach-test-"));
  const url = `file:${join(directory, "test.db")}`;
  await prepareDatabaseFile(url);
  execFileSync(
    process.execPath,
    [
      resolve(appRoot, "node_modules/prisma/build/index.js"),
      "migrate",
      "deploy",
    ],
    {
      cwd: appRoot,
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    },
  );
  client = createDatabaseClient(url);
  await seedStartups(client, await loadStartupDataset());
  await createProfileRepository(client).save({
    ...profile,
    expectedRevision: null,
  });
  time = new Date("2026-12-06T14:00:00Z");
  sends = 0;
  sender = async (attempt, settings) => {
    sends++;
    assert.equal(attempt.sender, settings.user);
    assert.equal(attempt.recipient, settings.user);
    return { status: "ACCEPTED", errorCode: null };
  };
  const draft = await createDraftRepository(client, { clock }).generate({
    requestId: randomUUID(),
    founderId: "drdroid-dipesh-mittal",
    expectedProfileRevision: 1,
    mode: "EVIDENCE",
  });
  draftId = draft.id;
});
afterEach(async () => {
  await client?.$disconnect();
  if (directory) await rm(directory, { recursive: true, force: true });
});

test("a reviewed self-test persists exact content, provenance and acceptance without claiming delivery", async () => {
  const attempt = await repo().send(draftId, input());
  assert.equal(sends, 1);
  assert.equal(attempt.status, "ACCEPTED");
  assert.equal(attempt.outcome, "NOT_RECORDED");
  assert.equal(attempt.recipient, config().user);
  assert.match(attempt.body, /founder was not contacted/);
  assert.match(attempt.subject, /^\[Proofr self-test\]/);
  assert.deepEqual(
    attempt.events.map((e) => e.kind),
    ["REVIEWED", "SMTP_ACCEPTED"],
  );
  assert.equal(attemptResponseSchema.safeParse({ attempt }).success, true);
  const other = createDatabaseClient(`file:${join(directory, "test.db")}`);
  try {
    assert.deepEqual(
      await createOutreachRepository(other, { clock }).get(attempt.id),
      attempt,
    );
  } finally {
    await other.$disconnect();
  }
});
test("recipient injection and missing review are rejected before any SMTP call", async () => {
  for (const patch of [
    { reviewed: false },
    { to: "founder@example.com" },
    { cc: ["founder@example.com"] },
    { expectedRecipient: "someone-else@gmail.com" },
  ])
    await assert.rejects(repo().send(draftId, { ...input(), ...patch }));
  assert.equal(sends, 0);
  assert.equal(await client.sendAttempt.count(), 0);
});
test("unconfigured Gmail fails safely without creating a send record", async () => {
  const unconfigured = createOutreachRepository(client, {
    clock,
    sender,
    config: () => {
      throw new MailSetupError("Setup required");
    },
  });
  await assert.rejects(unconfigured.send(draftId, input()), MailSetupError);
  assert.equal(sends, 0);
  assert.equal(await client.sendAttempt.count(), 0);
});
test("stale draft revisions and changed background/evidence cannot be sent", async () => {
  await assert.rejects(
    repo().send(draftId, { ...input(), expectedDraftRevision: 999 }),
    isStatus(409),
  );
  await createProfileRepository(client).save({
    ...profile,
    targetRole: "Changed role",
    expectedRevision: 1,
  });
  await assert.rejects(repo().send(draftId, input()), isStatus(409));
  assert.equal(sends, 0);
});
test("a founder placed on review hold cannot receive even a self-test for an old draft", async () => {
  await client.startup.update({
    where: { slug: "drdroid" },
    data: { reviewStatus: "REVIEW_REQUIRED", reviewReason: "Test hold" },
  });
  await assert.rejects(repo().send(draftId, input()), isStatus(409));
  assert.equal(sends, 0);
});
test("retries and a new request ID for the same accepted revision never resend", async () => {
  const request = input(),
    original = await repo().send(draftId, request);
  assert.equal((await repo().send(draftId, request)).id, original.id);
  assert.equal((await repo().send(draftId, input())).id, original.id);
  assert.equal(sends, 1);
  assert.equal(await client.sendAttempt.count(), 1);
  await assert.rejects(
    repo().send(draftId, { ...request, expectedDraftRevision: 2 }),
    isStatus(409),
  );
});
test("simultaneous requests dispatch only once and in-flight retries remain reads", async () => {
  const [a, b] = await Promise.all([
    repo().send(draftId, input()),
    repo().send(draftId, input()),
  ]);
  assert.equal(a.id, b.id);
  assert.equal(sends, 1);
});
test("a timed-out or interrupted send is uncertain and remains blocked against duplicate delivery", async () => {
  sender = async () => {
    sends++;
    return { status: "UNKNOWN", errorCode: "DELIVERY_UNCERTAIN" };
  };
  const first = await repo().send(draftId, input());
  assert.equal(first.status, "UNKNOWN");
  assert.equal((await repo().send(draftId, input())).id, first.id);
  assert.equal(sends, 1);
  // Simulate a process dying after reservation, before its result was committed.
  await client.sendAttempt.update({
    where: { id: first.id },
    data: { status: "SENDING", finishedAt: null },
  });
  time = new Date(time.getTime() + 121000);
  const interrupted = (await repo().get(first.id))!;
  assert.equal(interrupted.status, "UNKNOWN");
  assert.equal(interrupted.interrupted, true);
  assert.equal((await repo().list({ status: "UNKNOWN" })).total, 1);
  assert.equal((await repo().list({ status: "SENDING" })).total, 0);
  assert.equal((await repo().send(draftId, input())).id, first.id);
  assert.equal(sends, 1);
});
test("a known failed attempt requires a new request ID for an explicit retry", async () => {
  sender = async () => {
    sends++;
    return { status: "FAILED", errorCode: "AUTH_FAILED" };
  };
  const request = input(),
    failed = await repo().send(draftId, request);
  assert.equal(failed.status, "FAILED");
  await repo().send(draftId, request);
  assert.equal(sends, 1);
  const retry = await repo().send(draftId, input());
  assert.notEqual(retry.id, failed.id);
  assert.equal(sends, 2);
});
test("inbox observations and notes persist with an audit trail and stale-write protection", async () => {
  const first = await repo().send(draftId, input());
  const saved = await repo().update(first.id, {
    expectedRevision: first.revision,
    outcome: "INBOX_CONFIRMED",
    notes: "I checked Inbox; formatting is correct.",
  });
  assert.equal(saved.status, "ACCEPTED");
  assert.equal(saved.outcome, "INBOX_CONFIRMED");
  assert.equal(saved.events.at(-1)?.kind, "USER_UPDATE");
  assert.equal((await repo().get(first.id))?.notes, saved.notes);
  await assert.rejects(
    repo().update(first.id, {
      expectedRevision: first.revision,
      outcome: "NOT_RECEIVED",
      notes: "Stale",
    }),
    isStatus(409),
  );
  const noop = await repo().update(first.id, {
    expectedRevision: saved.revision,
    outcome: saved.outcome,
    notes: saved.notes,
  });
  assert.equal(noop.revision, saved.revision);
  assert.equal(noop.events.length, saved.events.length);
});
test("concurrent note updates cannot silently overwrite the same revision", async () => {
  const first = await repo().send(draftId, input());
  const results = await Promise.allSettled(
    ["First note", "Second note"].map((notes) =>
      repo().update(first.id, {
        expectedRevision: first.revision,
        outcome: "NOT_RECORDED",
        notes,
      }),
    ),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  assert.equal(results.filter((r) => r.status === "rejected").length, 1);
  const saved = (await repo().get(first.id))!;
  assert.equal(saved.events.filter((e) => e.kind === "USER_UPDATE").length, 1);
});
test("retrying a completed request after restart does not need credentials or call SMTP", async () => {
  const request = input(),
    first = await repo().send(draftId, request);
  const restarted = createOutreachRepository(client, {
    clock,
    config: () => {
      throw new MailSetupError("not configured");
    },
    sender: async () => {
      throw new Error("must not send");
    },
  });
  assert.equal((await restarted.send(draftId, request)).id, first.id);
  assert.equal(sends, 1);
});
test("unexpected SMTP exceptions remain uncertain without exposing provider secrets", async () => {
  sender = async () => {
    throw new Error("smtp secret-password private@example.com");
  };
  const first = await repo().send(draftId, input());
  assert.equal(first.status, "UNKNOWN");
  assert.ok(!JSON.stringify(first).includes("secret-password"));
  assert.equal((await repo().send(draftId, input())).id, first.id);
});
test("test-history pagination retains every attempt with no page overlap", async () => {
  sender = async () => ({ status: "FAILED", errorCode: "AUTH_FAILED" });
  for (let i = 0; i < 12; i++) {
    if (i && i % 4 === 0) time = new Date(time.getTime() + 3600001);
    await repo().send(draftId, input());
  }
  const first = await repo().list(),
    second = await repo().list({ page: 2 });
  assert.equal(first.total, 12);
  assert.equal(first.totalPages, 2);
  assert.equal(first.items.length, 10);
  assert.equal(second.items.length, 2);
  assert.equal(
    new Set([...first.items, ...second.items].map((a) => a.id)).size,
    12,
  );
});
test("tested content is immutable when a draft changes and a new revision can be reviewed separately", async () => {
  const first = await repo().send(draftId, input());
  const original = await client.emailDraft.findUniqueOrThrow({
    where: { id: draftId },
  });
  await createDraftRepository(client, { clock }).save(draftId, {
    subject: "A new reviewed subject",
    body: original.body,
    expectedRevision: 1,
  });
  const next = await repo().send(draftId, {
    ...input(),
    expectedDraftRevision: 2,
  });
  assert.notEqual(next.id, first.id);
  assert.equal(sends, 2);
  assert.equal((await repo().get(first.id))?.subject, first.subject);
  assert.equal((await repo().get(first.id))?.body, first.body);
});
test("failed tests allow notes but cannot be labelled as received", async () => {
  sender = async () => ({ status: "FAILED", errorCode: "AUTH_FAILED" });
  const first = await repo().send(draftId, input());
  await assert.rejects(
    repo().update(first.id, {
      expectedRevision: first.revision,
      outcome: "INBOX_CONFIRMED",
      notes: "",
    }),
    isStatus(422),
  );
  assert.equal(
    (
      await repo().update(first.id, {
        expectedRevision: first.revision,
        outcome: "NOT_RECORDED",
        notes: "Fix password",
      })
    ).notes,
    "Fix password",
  );
});
test("five-attempt hourly limit bounds explicit retries and listing supports empty status filters", async () => {
  sender = async () => ({ status: "FAILED", errorCode: "AUTH_FAILED" });
  for (let i = 0; i < 5; i++) await repo().send(draftId, input());
  await assert.rejects(repo().send(draftId, input()), isStatus(429));
  assert.equal((await repo().list({ status: "" })).total, 5);
  assert.equal(
    (await repo().list({ draftId, status: "FAILED", page: 1 })).items.length,
    5,
  );
  assert.equal((await repo().list({ page: 2 })).items.length, 0);
});
test("SQL constraints enforce a self-only envelope and durable dispatch reservation", async () => {
  const first = await repo().send(draftId, input());
  await assert.rejects(
    client.sendAttempt.update({
      where: { id: first.id },
      data: { recipient: "founder@example.com" },
    }),
  );
  await assert.rejects(
    client.sendAttempt.update({
      where: { id: first.id },
      data: { dispatchKey: null },
    }),
  );
  await assert.rejects(client.emailDraft.delete({ where: { id: draftId } }));
});
test("HTTP routes enforce strict input, local origins, bounded JSON and private replies", async () => {
  const handlers = createOutreachHandlers(repo());
  const request = (body: unknown, headers: Record<string, string> = {}) =>
    new Request(`http://localhost:3000/api/drafts/${draftId}/send-test`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        ...headers,
      },
      body: JSON.stringify(body),
    });
  assert.equal(
    (
      await handlers.send(
        request({ ...input(), to: "founder@example.com" }),
        draftId,
      )
    ).status,
    422,
  );
  assert.equal(
    (
      await handlers.send(
        request(input(), { Origin: "https://evil.example" }),
        draftId,
      )
    ).status,
    403,
  );
  assert.equal(
    (await handlers.send(request({ junk: "x".repeat(17 * 1024) }), draftId))
      .status,
    413,
  );
  const sent = await handlers.send(request(input()), draftId);
  assert.equal(sent.status, 200);
  assert.equal(sent.headers.get("cache-control"), "private, no-store");
  const { attempt } = await sent.json();
  assert.equal(
    (
      await handlers.update(
        request({
          expectedRevision: attempt.revision,
          outcome: "NOT_RECORDED",
          notes: "",
          subject: "Injected",
        }),
        attempt.id,
      )
    ).status,
    422,
  );
  assert.equal(
    (
      await handlers.list(
        new Request("http://localhost:3000/api/outreach?status="),
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await handlers.list(
        new Request("http://localhost:3000/api/outreach?page=1&page=2"),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await handlers.get(
        new Request("http://localhost:3000/api/outreach"),
        "bad-id",
      )
    ).status,
    404,
  );
});
