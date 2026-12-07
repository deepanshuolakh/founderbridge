import assert from "node:assert/strict";
import { test } from "node:test";
import {
  localModelActivity,
  withLocalModelTask,
  LocalModelTaskError,
  modelTaskErrorResponse,
} from "../src/lib/ai/runtime";
test("CV and drafting share one model slot and conflicting work is rejected before it starts", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  let called = false;
  const first = withLocalModelTask("CV_IMPORT", async () => {
    await gate;
    return "done";
  });
  assert.deepEqual(localModelActivity(), { busy: true, kind: "CV_IMPORT" });
  await assert.rejects(
    withLocalModelTask("DRAFT", async () => {
      called = true;
    }),
    (e) => e instanceof LocalModelTaskError && e.status === 429,
  );
  assert.equal(called, false);
  release();
  assert.equal(await first, "done");
  assert.equal(localModelActivity().busy, false);
});
test("failure and cancellation release the slot; responses stay private and provide retry guidance", async () => {
  await assert.rejects(
    withLocalModelTask("DRAFT", async () => {
      throw new Error("failure");
    }),
    /failure/,
  );
  const controller = new AbortController();
  await assert.rejects(
    withLocalModelTask(
      "DRAFT",
      async () => {
        controller.abort();
        return 1;
      },
      controller.signal,
    ),
    (e) => e instanceof LocalModelTaskError && e.status === 408,
  );
  assert.equal(localModelActivity().busy, false);
  assert.equal(await withLocalModelTask("DRAFT", async () => 42), 42);
  const response = modelTaskErrorResponse(
    new LocalModelTaskError("Busy", 429),
  )!;
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "5");
  assert.match(response.headers.get("Cache-Control")!, /no-store/);
  assert.equal(modelTaskErrorResponse(new Error("private error")), null);
});
