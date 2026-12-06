import assert from "node:assert/strict";
import { test } from "node:test";
import { datasetSchema, loadStartupDataset } from "../src/lib/startups/dataset";
import { assessCatalog } from "../src/lib/startups/quality";
const dataset = await loadStartupDataset();

test("quality report exposes conflicts, source gaps and freshness", () => {
  const report = assessCatalog(dataset, new Date("2026-12-05T12:00:00Z"));
  assert.ok(report.reviewRequired.some((item) => item.slug === "kailash-labs"));
  assert.ok(
    report.warnings.some(
      (item) => item.code === "NO_COMPANY_PRODUCT_CORROBORATION",
    ),
  );
  assert.ok(!report.warnings.some((item) => item.code === "STALE_REVIEW"));
  assert.ok(
    assessCatalog(dataset, new Date("2027-12-05")).warnings.some(
      (item) => item.code === "STALE_REVIEW",
    ),
  );
});
test("fact evidence and India presence are mandatory", () => {
  const input = structuredClone(dataset);
  input.startups[0].sources.forEach((source) => {
    source.supports = ["identity"];
  });
  assert.equal(datasetSchema.safeParse(input).success, false);
  const missing = structuredClone(dataset);
  missing.startups[0].founders[0].facts[0].sourceUrl = "";
  assert.equal(datasetSchema.safeParse(missing).success, false);
});
test("a review hold requires an explanation", () => {
  const input = structuredClone(dataset);
  input.startups[0].reviewStatus = "REVIEW_REQUIRED";
  input.startups[0].reviewReason = null;
  assert.equal(datasetSchema.safeParse(input).success, false);
});
