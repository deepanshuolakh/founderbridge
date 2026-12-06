import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { appRoot, getDatabaseUrl } from "../src/lib/db/config";
import { datasetSchema, loadStartupDataset } from "../src/lib/startups/dataset";

const dataset = await loadStartupDataset();

test("curated sample has sourced India-connected tech companies and founders", () => {
  assert.ok(dataset.startups.length >= 20);
  assert.ok(new Set(dataset.startups.map((s) => s.city)).size >= 5);
  for (const startup of dataset.startups) {
    assert.equal(startup.countryCode, "IN");
    assert.ok(startup.founders.length >= 1);
    assert.ok(startup.sourceUrl.startsWith("https://"));
    assert.ok(startup.selectionReason.length > 0);
  }
});

test("invalid or missing evidence cannot be imported", () => {
  const missingSource = structuredClone(dataset);
  missingSource.startups[0].sourceUrl = "";
  assert.equal(datasetSchema.safeParse(missingSource).success, false);
  const invalidDate = structuredClone(dataset);
  invalidDate.startups[0].reviewedOn = "2026-02-30";
  assert.equal(datasetSchema.safeParse(invalidDate).success, false);
});

test("duplicate companies, domain aliases and founder IDs are rejected", () => {
  const duplicate = structuredClone(dataset);
  duplicate.startups.push(structuredClone(duplicate.startups[0]));
  assert.equal(datasetSchema.safeParse(duplicate).success, false);
  const alias = structuredClone(dataset);
  alias.startups[1].website = "https://www.superkalam.com/";
  assert.equal(datasetSchema.safeParse(alias).success, false);
  const founder = structuredClone(dataset);
  founder.startups[1].founders[0].id = founder.startups[0].founders[0].id;
  assert.equal(datasetSchema.safeParse(founder).success, false);
});

test("unreviewed fields such as guessed emails cannot enter the fact seed", () => {
  const inventedEmail = structuredClone(dataset);
  Object.assign(inventedEmail.startups[0].founders[0], {
    email: "guessed@example.com",
  });
  assert.equal(datasetSchema.safeParse(inventedEmail).success, false);
});

test("database paths resolve consistently and remote or empty URLs are rejected", () => {
  assert.equal(
    getDatabaseUrl("file:./prisma/dev.db"),
    `file:${resolve(appRoot, "prisma/dev.db")}`,
  );
  assert.equal(
    getDatabaseUrl("file:/tmp/proofr-test.db"),
    "file:/tmp/proofr-test.db",
  );
  assert.throws(
    () => getDatabaseUrl("postgres://example.com/db"),
    /local SQLite/,
  );
  assert.throws(() => getDatabaseUrl("file:"), /local SQLite/);
  assert.throws(
    () => getDatabaseUrl("file:db.sqlite?mode=memory"),
    /local SQLite/,
  );
});
