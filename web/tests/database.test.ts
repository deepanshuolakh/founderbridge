import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, describe, test } from "node:test";
import { createDatabaseClient } from "../src/lib/db/client";
import { appRoot } from "../src/lib/db/config";
import { prepareDatabaseFile } from "../src/lib/db/prepare";
import { loadStartupDataset } from "../src/lib/startups/dataset";
import { createStartupRepository } from "../src/lib/startups/repository";
import {
  importEmailResearch,
  loadEmailResearch,
} from "../src/lib/email/research";
import { seedStartups } from "../src/lib/startups/seed";

const dataset = await loadStartupDataset();
const founderCount = dataset.startups.reduce(
  (n, s) => n + s.founders.length,
  0,
);
const research = await loadEmailResearch();
let directory: string;
let client: ReturnType<typeof createDatabaseClient>;

before(async () => {
  directory = await mkdtemp(join(tmpdir(), "proofr-db-test-"));
  const databaseUrl = `file:${join(directory, "test.db")}`;
  await prepareDatabaseFile(databaseUrl);
  execFileSync(
    process.execPath,
    [
      resolve(appRoot, "node_modules/prisma/build/index.js"),
      "migrate",
      "deploy",
    ],
    {
      cwd: appRoot,
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: "pipe",
    },
  );
  client = createDatabaseClient(databaseUrl);
  await seedStartups(client, dataset);
});

after(async () => {
  if (client) await client.$disconnect();
  if (directory) await rm(directory, { recursive: true, force: true });
});

function hasCode(code: string) {
  return (error: unknown) =>
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code;
}

describe("real SQLite database with committed migrations", () => {
  test("persists sourced companies, founders, dates and structured facts", async () => {
    const repository = createStartupRepository(client);
    const summary = await repository.summary();
    assert.equal(summary.startups, dataset.startups.length);
    assert.equal(summary.founders, founderCount);
    assert.equal(summary.knownEmails, 0);
    const company = await repository.findBySlug("drdroid");
    assert.ok(company);
    const founder = company.founders.find(
      (person) => person.name === "Siddarth Jain",
    );
    assert.ok(founder);
    assert.deepEqual(founder.education, ["IIT Delhi"]);
    assert.equal(
      company.sourceReviewedAt.toISOString().slice(0, 10),
      "2026-12-05",
    );
    assert.equal(founder.email, null);
    assert.equal(founder.emailStatus, "UNKNOWN");
    assert.equal(await repository.findBySlug("missing"), null);
  });

  test("can filter by sector with a deterministic alphabetical order", async () => {
    const { items: result } = await createStartupRepository(client).search({
      sector: "Fintech",
    });
    assert.equal(result.length, 4);
    assert.ok(result.every((startup) => startup.sector === "Fintech"));
    assert.deepEqual(
      result.map((startup) => startup.name),
      ["Infinity", "Paasa", "Yenmo", "xPay"],
    );
  });

  test("repeat imports are idempotent and update facts without erasing email research", async () => {
    const founderId = dataset.startups[0].founders[0].id;
    await client.founder.update({
      where: { id: founderId },
      data: {
        email: "research@example.com",
        emailStatus: "PUBLICLY_LISTED",
        emailSourceUrl: "https://example.com/test-evidence",
      },
    });
    const updated = structuredClone(dataset);
    updated.startups[0].summary =
      "Updated source summary for the integration test.";
    await seedStartups(client, updated);
    await seedStartups(client, updated);
    assert.equal(await client.startup.count(), dataset.startups.length);
    assert.equal(await client.founder.count(), founderCount);
    assert.equal(
      (
        await client.startup.findUniqueOrThrow({
          where: { slug: updated.startups[0].slug },
        })
      ).summary,
      updated.startups[0].summary,
    );
    assert.equal(
      (await client.founder.findUniqueOrThrow({ where: { id: founderId } }))
        .email,
      "research@example.com",
    );
    await client.founder.update({
      where: { id: founderId },
      data: { email: null, emailStatus: "UNKNOWN", emailSourceUrl: null },
    });
    await seedStartups(client, dataset);
  });

  test("a failed import rolls back earlier writes in the same transaction", async () => {
    const original = dataset.startups[0];
    const changed = structuredClone(original);
    changed.summary = "This must be rolled back.";
    const collision = structuredClone(dataset.startups[1]);
    collision.slug = "collision";
    collision.founders.forEach((founder, i) => {
      founder.id = `collision-founder-${i}`;
    });
    // Valid within this input, but its website already belongs to another DB row.
    await assert.rejects(
      seedStartups(client, { ...dataset, startups: [changed, collision] }),
      hasCode("P2002"),
    );
    assert.equal(
      (
        await client.startup.findUniqueOrThrow({
          where: { slug: original.slug },
        })
      ).summary,
      original.summary,
    );
    assert.equal(await client.startup.count(), dataset.startups.length);
  });

  test("foreign keys prevent orphan founders and accidental deletion of their startup", async () => {
    await assert.rejects(
      client.founder.create({
        data: {
          id: "orphan-founder",
          startupSlug: "missing",
          name: "Test Founder",
          role: "Founder",
          bio: "Test only.",
          education: [],
          priorOrganizations: [],
          interests: [],
          sourceUrl: "https://example.com",
          sourceReviewedAt: new Date(),
        },
      }),
      hasCode("P2003"),
    );
    await assert.rejects(
      client.startup.delete({ where: { slug: "drdroid" } }),
      hasCode("P2003"),
    );
  });
});

test("unchanged imports preserve timestamps and manual evidence", async () => {
  const founderId = dataset.startups[0].founders[0].id;
  const before = await client.founder.findUniqueOrThrow({
    where: { id: founderId },
  });
  await client.founderFact.create({
    data: {
      id: "manual-fact",
      founderId,
      kind: "PROJECT",
      value: "Test-only manual evidence",
      detail: "Manual evidence retention test",
      sourceUrl: "https://example.com",
      sourceKind: "FOUNDER",
      sourceReviewedAt: new Date(),
    },
  });
  const result = await seedStartups(client, dataset);
  assert.equal(result.updated, 0);
  assert.equal(result.created, 0);
  assert.equal(
    (
      await client.founder.findUniqueOrThrow({ where: { id: founderId } })
    ).updatedAt.getTime(),
    before.updatedAt.getTime(),
  );
  assert.ok(
    await client.founderFact.findUnique({ where: { id: "manual-fact" } }),
  );
});

test("older snapshots cannot overwrite reviewed data", async () => {
  const old = structuredClone(dataset);
  old.startups[0].reviewedOn = "2026-01-01";
  await assert.rejects(seedStartups(client, old), /older source snapshot/);
});

test("search is bounded, paginated and excludes review holds and stale sources", async () => {
  const repo = createStartupRepository(
    client,
    () => new Date("2026-12-05T12:00:00Z"),
  );
  const first = await repo.search({ page: 1, pageSize: 3 });
  const second = await repo.search({ page: 2, pageSize: 3 });
  assert.equal(first.items.length, 3);
  assert.equal(
    first.total,
    dataset.startups.filter((s) => s.reviewStatus === "READY").length,
  );
  assert.ok(first.items.every((s) => s.reviewStatus === "READY"));
  assert.ok(
    !first.items.some((a) => second.items.some((b) => a.slug === b.slug)),
  );
  assert.equal(
    (await repo.search({ city: "Kochi" })).items[0].slug,
    "surveysparrow",
  );
  assert.equal(
    (await repo.search({ query: "CLUESO" })).items[0].slug,
    "clueso",
  );
  await assert.rejects(repo.search({ pageSize: 1000 }));
  const future = createStartupRepository(
    client,
    () => new Date("2027-12-05T12:00:00Z"),
  );
  assert.equal((await future.search()).total, 0);
  assert.ok((await future.search({ includeStale: true })).total > 0);
});

test("typed founder facts distinguish projects and research from employment", async () => {
  const repo = createStartupRepository(client);
  const company = await repo.findBySlug("kailash-labs");
  assert.ok(company);
  assert.ok(
    company.founders[0].facts.some(
      (fact) => fact.kind === "RESEARCH" && fact.value === "KAIST",
    ),
  );
  assert.ok(
    !company.founders[0].facts.some(
      (fact) => fact.kind === "EMPLOYMENT" && fact.value === "KAIST",
    ),
  );
});

test("email research preserves domain checks and enforces same-company founder ownership", async () => {
  await importEmailResearch(client, research);
  const candidate = research.candidates[0];
  await client.emailCandidate.update({
    where: { id: candidate.id },
    data: {
      mxStatus: "MX_PRESENT",
      mxRecords: [{ exchange: "mx.example.com", priority: 10 }],
      dnsCheckedAt: new Date(),
    },
  });
  assert.equal((await importEmailResearch(client, research)).changed, 0);
  assert.equal(
    (
      await client.emailCandidate.findUniqueOrThrow({
        where: { id: candidate.id },
      })
    ).mxStatus,
    "MX_PRESENT",
  );
  const refreshed = structuredClone(research);
  refreshed.candidates[0].purpose += " Additional source context.";
  await importEmailResearch(client, refreshed);
  assert.equal(
    (
      await client.emailCandidate.findUniqueOrThrow({
        where: { id: candidate.id },
      })
    ).mxStatus,
    "MX_PRESENT",
  );
  const wrongCompany = structuredClone(research);
  wrongCompany.candidates[0].id = "wrong-company";
  wrongCompany.candidates[0].address = "test@example.com";
  wrongCompany.candidates[0].founderId = dataset.startups[0].founders[0].id;
  await assert.rejects(
    importEmailResearch(client, wrongCompany),
    hasCode("P2003"),
  );
  assert.equal(
    await client.emailCandidate.findUnique({ where: { id: "wrong-company" } }),
    null,
  );
});

test("changing a candidate address invalidates its previous DNS evidence", async () => {
  const updated = structuredClone(research);
  updated.candidates[0].address = "changed@example.com";
  await importEmailResearch(client, updated);
  const row = await client.emailCandidate.findUniqueOrThrow({
    where: { id: updated.candidates[0].id },
  });
  assert.equal(row.mxStatus, "NOT_CHECKED");
  assert.deepEqual(row.mxRecords, []);
  assert.equal(row.dnsCheckedAt, null);
});

test("database constraints stop a domain check being labelled mailbox verification", async () => {
  const row = await client.emailCandidate.findFirstOrThrow();
  await assert.rejects(
    client.emailCandidate.update({
      where: { id: row.id },
      data: { mailboxStatus: "VERIFIED" },
    }),
  );
});
