import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareCvModelInput, extractCv } from "../src/lib/cv/model";
import { cvSourceLines } from "../src/lib/cv/plan";
import type { ParsedCv } from "../src/lib/cv/schema";
const document = (text: string): ParsedCv => ({
  format: "PDF",
  pages: 1,
  blocks: [{ id: "p1", label: "PDF page 1", text }],
  warnings: [],
});
test("CV inference budgeting retains all source lines and reserves output space", () => {
  const input = document("Example Learner\nSkills: C | C++ | Python");
  const prepared = prepareCvModelInput(input);
  const payload = JSON.parse(prepared.messages[1].content);
  assert.deepEqual(
    payload.sourceLines,
    cvSourceLines(input).map((line) => ({ id: line.id, text: line.text })),
  );
  assert.equal(
    prepared.promptBytes,
    Buffer.byteLength(
      prepared.messages.map((m) => m.content).join("\n"),
      "utf8",
    ),
  );
  assert.ok(
    Math.ceil(prepared.promptBytes / 2) + 4096 + 512 <= prepared.contextLength,
  );
});
test("excessive line overhead is rejected before any model or status request", async () => {
  let requests = 0;
  const fetcher: typeof fetch = async () => {
    requests++;
    throw new Error("should not run");
  };
  await assert.rejects(
    extractCv(
      document(Array.from({ length: 301 }, (_, i) => "line " + i).join("\n")),
      undefined,
      fetcher,
    ),
    /too many text lines/,
  );
  assert.equal(requests, 0);
});
test("serialized prompt overhead and Unicode bytes are bounded without silently dropping text", () => {
  assert.throws(
    () => prepareCvModelInput(document("x".repeat(23000))),
    /input budget/,
  );
  assert.throws(
    () => prepareCvModelInput(document("界".repeat(8000))),
    /input budget/,
  );
});
