import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createDomainChecker,
  type DnsClient,
} from "../src/lib/email/domain-check";
import {
  emailResearchSchema,
  loadEmailResearch,
} from "../src/lib/email/research";
import { estimateResearchCost } from "../src/lib/email/cost";
import { fingerprint } from "../src/lib/startups/identity";

const fail = (code: string) =>
  Promise.reject(Object.assign(new Error(code), { code }));
const dns = (overrides: Partial<DnsClient> = {}): DnsClient => ({
  resolveMx: async () => [{ exchange: "mx.example.com", priority: 10 }],
  resolve4: async () => [],
  resolve6: async () => [],
  ...overrides,
});

test("MX checks are cached per domain and never verify a mailbox", async () => {
  let calls = 0;
  const check = createDomainChecker(
    dns({
      resolveMx: async () => {
        calls++;
        return [{ exchange: "mx.example.com", priority: 10 }];
      },
    }),
  );
  const [one, two] = await Promise.all([
    check("Example.com"),
    check("example.com."),
  ]);
  assert.equal(calls, 1);
  assert.equal(one.status, "MX_PRESENT");
  assert.equal(two.mailboxStatus, "NOT_CHECKED");
});
test("null MX explicitly means no mail service", async () => {
  const result = await createDomainChecker(
    dns({ resolveMx: async () => [{ exchange: "", priority: 0 }] }),
  )("example.com");
  assert.equal(result.status, "NULL_MX");
});
test("mixed null MX is inconclusive rather than a positive result", async () => {
  const result = await createDomainChecker(
    dns({
      resolveMx: async () => [
        { exchange: ".", priority: 0 },
        { exchange: "mx.example.com", priority: 10 },
      ],
    }),
  )("example.com");
  assert.equal(result.status, "INCONCLUSIVE");
});
test("no MX can use implicit A/AAAA routing without proving acceptance", async () => {
  const result = await createDomainChecker(
    dns({
      resolveMx: () => fail("ENODATA"),
      resolve4: async () => ["192.0.2.1"],
    }),
  )("example.com");
  assert.equal(result.status, "IMPLICIT_MX");
  assert.equal(result.mailboxStatus, "NOT_CHECKED");
});
test("DNS failures remain distinct from a non-existent domain", async () => {
  assert.equal(
    (
      await createDomainChecker(dns({ resolveMx: () => fail("ETIMEOUT") }))(
        "example.com",
      )
    ).status,
    "INCONCLUSIVE",
  );
  assert.equal(
    (
      await createDomainChecker(dns({ resolveMx: () => fail("ENOTFOUND") }))(
        "example.com",
      )
    ).status,
    "DOMAIN_NOT_FOUND",
  );
  assert.equal(
    (
      await createDomainChecker(dns({ resolveMx: () => fail("ENODATA") }))(
        "example.com",
      )
    ).status,
    "NO_MAIL_ROUTE",
  );
});
test("address lookup failure is not reported as a definitive missing route", async () => {
  const result = await createDomainChecker(
    dns({ resolveMx: () => fail("ENODATA"), resolve4: () => fail("ETIMEOUT") }),
  )("example.com");
  assert.equal(result.status, "INCONCLUSIVE");
});
test("invalid and local-only domains are rejected before DNS", () => {
  const check = createDomainChecker(dns());
  assert.throws(() => check("localhost"));
  assert.throws(() => check("127.0.0.1"));
  assert.throws(() => check("bad domain.com"));
});
test("shared addresses cannot be imported as individual founder contacts", async () => {
  const input = await loadEmailResearch();
  const changed = structuredClone(input);
  changed.candidates[0].contactKind = "SHARED";
  assert.equal(emailResearchSchema.safeParse(changed).success, false);
  Object.assign(changed.candidates[0], { mailboxStatus: "VERIFIED" });
  assert.equal(emailResearchSchema.safeParse(changed).success, false);
});
test("labour estimates expose assumptions and exclude unsupported success guarantees", () => {
  assert.equal(estimateResearchCost(1000, 3, 300).labourCostInr, 15000);
  assert.equal(estimateResearchCost(1000, 3, 300).labourHours, 50);
  assert.throws(() => estimateResearchCost(-1, 3, 300));
});
test("snapshot fingerprints are order-stable and sensitive to review dates", () => {
  assert.equal(fingerprint({ b: 2, a: 1 }), fingerprint({ a: 1, b: 2 }));
  assert.notEqual(
    fingerprint(new Date("2026-12-05")),
    fingerprint(new Date("2026-12-06")),
  );
});
