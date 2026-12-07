import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import {
  contactFileSchema,
  queryContacts,
  type ContactFile,
} from "../src/lib/contacts/schema";
import { importContacts, readContacts } from "../src/lib/contacts/store";
import { createContactsHandler } from "../src/lib/contacts/http";
const row = {
  company: "Example Labs",
  companyLinkedin: "https://www.linkedin.com/company/example-labs/",
  person: "Fictional Learner",
  role: "Recruiter",
  linkedin: "https://www.linkedin.com/in/fictional-learner/",
  emails: ["fictional@example.invalid"],
  page: 2,
  notes: "User-supplied, not independently verified.",
};
const fixture = (): ContactFile => ({
  version: 1,
  sourceName: "fictional-source.pdf",
  sourceSha256: "a".repeat(64),
  importedOn: "2026-12-07",
  records: [row],
});
test("unverified contact imports require safe links and explicit source provenance", () => {
  for (const bad of [
    { ...fixture(), sourceSha256: "unknown" },
    { ...fixture(), records: [{ ...row, linkedin: "javascript:alert(1)" }] },
    {
      ...fixture(),
      records: [
        {
          ...row,
          companyLinkedin: "https://linkedin.com.evil.invalid/company/a",
        },
      ],
    },
    { ...fixture(), records: [{ ...row, emails: ["not-an-email"] }] },
    { ...fixture(), records: [{ ...row, phone: "private phone" }] },
  ])
    assert.equal(contactFileSchema.safeParse(bad).success, false);
  assert.equal(queryContacts(fixture(), {}).status, "USER_SUPPLIED_UNVERIFIED");
});
test("private import deduplicates, round-trips and preserves existing data when replacement is invalid", async () => {
  const dir = await mkdtemp(join(tmpdir(), "founderbridge-contacts-"));
  try {
    assert.equal(await readContacts(dir), null);
    const data = fixture();
    data.records.push({
      ...row,
      linkedin: row.linkedin + "?trk=source",
      emails: ["second@example.invalid"],
    });
    await importContacts(data, dir);
    const saved = await readContacts(dir);
    assert.equal(saved!.records.length, 1);
    assert.deepEqual(saved!.records[0].emails, [
      "fictional@example.invalid",
      "second@example.invalid",
    ]);
    const before = await readFile(join(dir, "contacts.json"), "utf8");
    await assert.rejects(
      importContacts(
        { ...data, records: [{ ...row, emails: ["broken"] }] },
        dir,
      ),
    );
    assert.equal(await readFile(join(dir, "contacts.json"), "utf8"), before);
    await writeFile(join(dir, "contacts.json"), "{broken");
    await assert.rejects(readContacts(dir));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("contact search distinguishes company and POC counts and filters source-listed founder titles", () => {
  const f = fixture();
  f.records = Array.from({ length: 25 }, (_, i) => ({
    ...row,
    person: `Learner ${i}`,
    linkedin: `https://www.linkedin.com/in/fictional-${i}/`,
    role: i === 24 ? "Co-Founder" : "Recruiter",
  }));
  const first = queryContacts(f, {}),
    second = queryContacts(f, { page: 2 });
  assert.equal(first.companies, 1);
  assert.equal(first.contacts, 25);
  assert.equal(first.items.length, 20);
  assert.equal(second.items.length, 5);
  assert.equal(first.totalPages, 2);
  assert.equal(queryContacts(f, { kind: "FOUNDER" }).total, 1);
  assert.equal(queryContacts(f, { q: "LEARNER 24" }).total, 1);
  assert.equal(queryContacts(f, { q: "does not exist" }).total, 0);
  assert.equal(queryContacts(null, {}).source, null);
  assert.throws(() => queryContacts(f, { page: -1 }));
});
test("contact endpoints enforce local access, private headers, bounded filters and safe errors", async () => {
  const handle = createContactsHandler(async () => fixture());
  const response = await handle(new Request("http://localhost/api/contacts"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.equal((await response.json()).items.length, 1);
  assert.equal(
    (
      await handle(
        new Request("http://localhost/api/contacts", {
          headers: { Origin: "https://evil.invalid" },
        }),
      )
    ).status,
    403,
  );
  for (const path of [
    "?q=x&q=y",
    "?page=0",
    "?secret=extra",
    "?q=" + "x".repeat(121),
  ])
    assert.equal(
      (await handle(new Request("http://localhost/api/contacts" + path)))
        .status,
      400,
    );
  const fail = createContactsHandler(async () => {
    throw new Error("PRIVATE_PATH_OR_PERSON");
  });
  const error = await fail(new Request("http://localhost/api/contacts"));
  assert.equal(error.status, 500);
  assert.ok(!(await error.text()).includes("PRIVATE_PATH_OR_PERSON"));
});

test("the published contact sample has 200 distinct business-email contacts without phone or alumni fields", async () => {
  const { resolve } = await import("node:path");
  const file = contactFileSchema.parse(
    JSON.parse(
      await readFile(resolve("data/company-contacts-sample.json"), "utf8"),
    ),
  );
  assert.equal(file.visibility, "PUBLIC_SAMPLE");
  assert.equal(file.records.length, 200);
  assert.equal(
    new Set(file.records.map((r) => new URL(r.linkedin).pathname.toLowerCase()))
      .size,
    200,
  );
  assert.equal(
    new Set(file.records.map((r) => r.emails[0].toLowerCase())).size,
    200,
  );
  assert.equal(new Set(file.records.map((r) => r.companyLinkedin)).size, 200);
  for (const row of file.records) {
    assert.equal(row.emails.length, 1);
    assert.equal(new URL(row.linkedin).search, "");
    assert.equal(new URL(row.companyLinkedin).search, "");
    assert.ok(
      !/(?:gmail|yahoo|hotmail|outlook|live|icloud|aol|protonmail|rediffmail)\./i.test(
        row.emails[0].split("@")[1],
      ),
    );
    assert.deepEqual(
      Object.keys(row).sort(),
      [
        "company",
        "companyLinkedin",
        "person",
        "role",
        "linkedin",
        "emails",
        "page",
        "notes",
      ].sort(),
    );
  }
  assert.equal(queryContacts(file, {}).dataset, "PUBLIC_SAMPLE");
});

test("a fresh checkout uses the public sample while private imports take precedence and corruption remains visible", async () => {
  const { resolve } = await import("node:path");
  const { readContactLibrary } = await import("../src/lib/contacts/store");
  const dir = await mkdtemp(join(tmpdir(), "founderbridge-public-sample-"));
  const samplePath = resolve("data/company-contacts-sample.json");
  try {
    const read = () => readContactLibrary(dir, samplePath);
    const handle = createContactsHandler(read);
    const initial = await handle(new Request("http://localhost/api/contacts"));
    const data = await initial.json();
    assert.equal(initial.status, 200);
    assert.equal(data.contacts, 200);
    assert.equal(data.companies, 200);
    assert.equal(data.items.length, 20);
    assert.equal(data.totalPages, 10);
    assert.equal(data.dataset, "PUBLIC_SAMPLE");
    await importContacts(fixture(), dir);
    assert.equal((await read())!.records.length, 1);
    assert.equal(queryContacts(await read(), {}).dataset, "PRIVATE_IMPORT");
    await writeFile(join(dir, "contacts.json"), "{damaged");
    assert.equal(
      (await handle(new Request("http://localhost/api/contacts"))).status,
      500,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
