import assert from "node:assert/strict";
import { test } from "node:test";
import { createCvImportHandler } from "../src/lib/cv/http";
import { CvImportError } from "../src/lib/cv/error";
import { MAX_CV_REQUEST_BYTES } from "../src/lib/cv/limits";
import { pdfFixture } from "./fixtures/cv";
import type { CvFact, ParsedCv } from "../src/lib/cv/schema";
const document: ParsedCv = {
  format: "PDF",
  pages: 1,
  blocks: [{ id: "p1", label: "PDF page 1", text: "Aarav Shah" }],
  warnings: [],
};
const facts: CvFact[] = [
  {
    id: "fact-1",
    field: "name",
    value: "Aarav Shah",
    source: { id: "p1", label: "PDF page 1", quote: "Aarav Shah" },
  },
];
const extracted = {
  facts,
  warnings: [],
  model: "test-model",
  modelDigest: "test-digest",
};
const deps = { parse: async () => document, extract: async () => extracted };
function request(form?: FormData, origin = "http://localhost:3000") {
  const body = form ?? new FormData();
  if (!form)
    body.append(
      "cv",
      new File([pdfFixture()], "fictional.pdf", { type: "application/pdf" }),
    );
  return new Request("http://localhost:3000/api/profile/import", {
    method: "POST",
    headers: { origin },
    body,
  });
}
test("CV HTTP accepts one matching file and returns a private review result", async () => {
  const response = await createCvImportHandler(deps)(request());
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control")!, /no-store/);
  const body = await response.json();
  assert.equal(body.result.version, "cv-evidence-v1");
  assert.equal(body.result.facts[0].value, "Aarav Shah");
});
test("CV HTTP rejects cross-origin, duplicate fields, malformed uploads and byte overflow before model calls", async () => {
  let called = 0;
  const handler = createCvImportHandler({
    ...deps,
    parse: async () => {
      called++;
      return document;
    },
  });
  assert.equal(
    (await handler(request(undefined, "https://evil.example"))).status,
    403,
  );
  const duplicate = new FormData();
  duplicate.append("cv", new File([pdfFixture()], "a.pdf"));
  duplicate.append("extra", "injected");
  assert.equal((await handler(request(duplicate))).status, 400);
  assert.equal(
    (
      await handler(
        new Request("http://localhost/api/profile/import", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        }),
      )
    ).status,
    415,
  );
  assert.equal(
    (
      await handler(
        new Request("http://localhost/api/profile/import", {
          method: "POST",
          headers: { "content-type": "multipart/form-data; boundary=x" },
          body: "broken",
        }),
      )
    ).status,
    400,
  );
  const oversized = new Request("http://localhost/api/profile/import", {
    method: "POST",
    headers: { "content-type": "multipart/form-data; boundary=x" },
    body: new Uint8Array(MAX_CV_REQUEST_BYTES + 1),
  });
  assert.equal((await handler(oversized)).status, 413);
  assert.equal(called, 0);
});
test("CV HTTP serializes imports and releases its slot after failure", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  const handler = createCvImportHandler({
    ...deps,
    extract: async () => {
      calls++;
      if (calls === 1) {
        await gate;
        throw new CvImportError("Local model unavailable.", 503);
      }
      return extracted;
    },
  });
  const first = handler(request());
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal((await handler(request())).status, 429);
  release();
  assert.equal((await first).status, 503);
  assert.equal((await handler(request())).status, 200);
});
test("unexpected errors never expose document content or internal exceptions", async () => {
  const response = await createCvImportHandler({
    ...deps,
    parse: async () => {
      throw new Error("PRIVATE CV CONTENT");
    },
  })(request());
  assert.equal(response.status, 500);
  assert.doesNotMatch(await response.text(), /PRIVATE/);
});
