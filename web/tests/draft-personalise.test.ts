import assert from "node:assert/strict";
import { test } from "node:test";
import { projectContribution } from "../src/lib/drafts/personalise";
test("contributions keep decimals, punctuation and whole sentences without inventing a shortened claim", () => {
  assert.equal(
    projectContribution("• Reduced latency by 2.5%. Added monitoring."),
    "Reduced latency by 2.5%.",
  );
  assert.equal(projectContribution("A".repeat(301)), "");
  assert.equal(projectContribution("word ".repeat(41) + "."), "");
  assert.equal(projectContribution(""), "");
});
