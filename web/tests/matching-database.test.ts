import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { createDatabaseClient } from "../src/lib/db/client";
import { appRoot } from "../src/lib/db/config";
import { prepareDatabaseFile } from "../src/lib/db/prepare";
import { loadStartupDataset } from "../src/lib/startups/dataset";
import { seedStartups } from "../src/lib/startups/seed";
import { createProfileRepository } from "../src/lib/profile/repository";
import { createMatchingRepository } from "../src/lib/matching/repository";
import { createMatchingHandlers } from "../src/lib/matching/http";
import {
  founderResponseSchema,
  matchResponseSchema,
} from "../src/lib/matching/schema";

let directory: string;
let client: ReturnType<typeof createDatabaseClient>;
const now = () => new Date("2026-12-06T12:00:00Z");
const dataset = await loadStartupDataset();
let repository: ReturnType<typeof createMatchingRepository>;
let handlers: ReturnType<typeof createMatchingHandlers>;
const request = (query = "") =>
  new Request(`http://localhost:3000/api/matches${query}`);
before(async () => {
  directory = await mkdtemp(join(tmpdir(), "proofr-matching-test-"));
  const url = `file:${join(directory, "test.db")}`;
  await prepareDatabaseFile(url);
  execFileSync(
    process.execPath,
    [
      resolve(appRoot, "node_modules/prisma/build/index.js"),
      "migrate",
      "deploy",
    ],
    { cwd: appRoot, env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" },
  );
  client = createDatabaseClient(url);
  await seedStartups(client, dataset);
  repository = createMatchingRepository(client, now);
  handlers = createMatchingHandlers(repository);
});
after(async () => {
  if (client) await client.$disconnect();
  if (directory) await rm(directory, { recursive: true, force: true });
});

test("without a background the real pool is exploratory and review holds are excluded", async () => {
  const result = await repository.list({ pageSize: 50 });
  assert.equal(result.profile, null);
  assert.equal(result.eligible, 35);
  assert.equal(result.excluded, 4);
  assert.equal(result.items.length, 35);
  assert.ok(result.items.every((item) => item.points === 0));
  for (const slug of ["redapto", "kailash-labs", "ressl-ai"])
    assert.ok(!result.items.some((item) => item.founder.company.slug === slug));
  assert.equal(matchResponseSchema.safeParse(result).success, true);
});
test("saved factual background ranks relevant founders across the entire catalog", async () => {
  await createProfileRepository(client).save({
    expectedRevision: null,
    name: "Test learner",
    email: "private@example.com",
    headline: "",
    location: "",
    bio: "",
    targetRole: "Engineering intern",
    workMode: "REMOTE",
    skills: ["TypeScript"],
    interests: ["Game development", "Devtools"],
    preferredSectors: ["Developer tools"],
    preferredLocations: ["Bangalore"],
    education: [
      {
        institution: "Indian Institute of Technology Delhi",
        degree: "",
        fieldOfStudy: "",
      },
    ],
    experience: [],
    projects: [],
  });
  const result = await repository.list();
  assert.equal(result.items[0].founder.id, "drdroid-dipesh-mittal");
  assert.equal(result.items[0].points, 72);
  assert.equal(result.items[0].sharedPoints, 52);
  assert.equal(result.profile?.revision, 1);
  assert.ok(result.relevant > 0);
  assert.equal(JSON.stringify(result).includes("private@example.com"), false);
  const all = await repository.list({ pageSize: 50 });
  for (let page = 1; page <= Math.ceil(all.total / 3); page++) {
    const part = await repository.list({ page, pageSize: 3 });
    assert.deepEqual(part.items, all.items.slice((page - 1) * 3, page * 3));
  }
});
test("filters retain ranking, city aliases work, and search includes founder and company names", async () => {
  const all = await repository.list({ pageSize: 50 });
  const selected = all.items.filter(
    (item) => item.founder.company.sector === "Developer tools",
  );
  assert.deepEqual(
    (await repository.list({ sector: "Developer tools", pageSize: 50 })).items,
    selected,
  );
  assert.deepEqual(
    (await repository.list({ city: "Bangalore", pageSize: 50 })).items,
    (await repository.list({ city: "Bengaluru", pageSize: 50 })).items,
  );
  assert.equal(
    (await repository.list({ q: "Dipesh Mittal" })).items[0].founder.id,
    "drdroid-dipesh-mittal",
  );
  assert.ok(
    (await repository.list({ q: "DrDroid" })).items.every(
      (item) => item.founder.company.slug === "drdroid",
    ),
  );
  assert.ok(
    (await repository.list({ relevantOnly: "true", pageSize: 50 })).items.every(
      (item) => item.points > 0,
    ),
  );
  assert.equal((await repository.list({ q: "no such founder" })).total, 0);
  assert.equal((await repository.list({ page: 10000 })).items.length, 0);
});
test("detail and list share the same evidence, and held records cannot be accessed directly", async () => {
  const list = await repository.list();
  const detail = await repository.detail(list.items[0].founder.id);
  assert.deepEqual(detail?.match, list.items[0]);
  assert.equal(founderResponseSchema.safeParse(detail).success, true);
  assert.ok(
    detail?.match.founder.facts.every(
      (fact) => fact.sourceUrl && fact.sourceReviewedAt,
    ),
  );
  assert.equal(await repository.detail("redapto-anirudh-pupneja"), null);
  assert.equal(await repository.detail("nonexistent"), null);
});
test("changing a saved profile recomputes matches with the new revision", async () => {
  const profiles = createProfileRepository(client),
    current = (await profiles.get())!;
  await profiles.save({
    ...current.data,
    education: [],
    interests: [],
    preferredLocations: [],
    preferredSectors: [],
    expectedRevision: current.revision,
  });
  const result = await repository.list();
  assert.equal(result.profile?.revision, 2);
  assert.equal(result.relevant, 0);
  const restored = await profiles.get();
  await profiles.save({
    ...current.data,
    expectedRevision: restored!.revision,
  });
});
test("stale individual evidence loses its points without hiding a fresh identity", async () => {
  const fact = await client.founderFact.findFirstOrThrow({
    where: { founderId: "drdroid-dipesh-mittal", kind: "EDUCATION" },
  });
  const before = (await repository.detail(fact.founderId))!;
  try {
    await client.founderFact.update({
      where: { id: fact.id },
      data: { sourceReviewedAt: new Date("2020-01-01") },
    });
    const after = (await repository.detail(fact.founderId))!;
    assert.equal(after.match.points, before.match.points - 36);
    assert.equal(
      after.match.founder.facts.find((item) => item.id === fact.id)?.fresh,
      false,
    );
  } finally {
    await client.founderFact.update({
      where: { id: fact.id },
      data: { sourceReviewedAt: fact.sourceReviewedAt },
    });
  }
});
test("stale or future entity reviews are excluded from both endpoints", async () => {
  const id = "drdroid-dipesh-mittal",
    founder = await client.founder.findUniqueOrThrow({ where: { id } });
  try {
    for (const date of ["2020-01-01", "2027-01-01"]) {
      await client.founder.update({
        where: { id },
        data: { sourceReviewedAt: new Date(date) },
      });
      assert.equal(await repository.detail(id), null);
      assert.ok(
        !(await repository.list({ pageSize: 50 })).items.some(
          (item) => item.founder.id === id,
        ),
      );
    }
  } finally {
    await client.founder.update({
      where: { id },
      data: { sourceReviewedAt: founder.sourceReviewedAt },
    });
  }
});
test("query validation, private response headers and local-only access are enforced", async () => {
  const response = await handlers.list(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  for (const query of [
    "?page=0",
    "?page=1.5",
    "?pageSize=1000",
    "?sector=MadeUp",
    "?page=1&page=2",
    "?includeReviewRequired=true",
    "?q=" + "a".repeat(101),
  ])
    assert.equal((await handlers.list(request(query))).status, 400);
  assert.equal(
    (await handlers.list(new Request("https://public.example/api/matches")))
      .status,
    403,
  );
  assert.equal(
    (
      await handlers.detail(
        new Request("http://localhost:3000/api/founders/test", {
          headers: { Origin: "https://untrusted.example" },
        }),
        "drdroid-dipesh-mittal",
      )
    ).status,
    403,
  );
  assert.equal(
    (await handlers.detail(request(), "../../etc/passwd")).status,
    404,
  );
  assert.equal((await handlers.detail(request(), "nonexistent")).status, 404);
});
test("storage failure is an error, not an empty successful list", async () => {
  const failing = createMatchingHandlers({
    list: async () => {
      throw new Error("secret path");
    },
    detail: async () => {
      throw new Error("secret path");
    },
  });
  const response = await failing.list(request());
  assert.equal(response.status, 500);
  assert.equal(
    JSON.stringify(await response.json()).includes("secret path"),
    false,
  );
  assert.equal((await failing.detail(request(), "valid-id")).status, 500);
});

test("view counts and the shared-background filter describe the filtered pool, not the whole catalog", async () => {
  const all = await repository.list({ pageSize: 50 });
  const shared = await repository.list({ connection: "shared", pageSize: 50 });
  assert.deepEqual(
    shared.items,
    all.items.filter((item) => item.sharedPoints > 0),
  );
  assert.equal(shared.sharedConnections, shared.total);
  assert.equal(shared.companyFits, 0);
  assert.equal(shared.exploratory, 0);
  const filtered = await repository.list({ q: "Dipesh Mittal" });
  assert.equal(filtered.total, 1);
  assert.equal(filtered.relevant, 1);
  assert.equal(filtered.sharedConnections, 1);
  for (const view of [
    all,
    shared,
    filtered,
    await repository.list({ q: "no such founder" }),
  ])
    assert.equal(
      view.sharedConnections + view.companyFits + view.exploratory,
      view.total,
    );
  const supported = await repository.list({
    connection: "supported",
    pageSize: 50,
  });
  assert.ok(supported.items.every((item) => item.points > 0));
  assert.equal(
    (await handlers.list(request("?connection=unknown"))).status,
    400,
  );
});

test("city reasons use the actual India-location source on the real sample", async () => {
  const profiles = createProfileRepository(client),
    current = (await profiles.get())!;
  try {
    await profiles.save({
      ...current.data,
      preferredLocations: ["Chennai"],
      expectedRevision: current.revision,
    });
    const detail = (await repository.detail("rocketlane-srikrishnan-ganesan"))!;
    assert.equal(
      detail.match.reasons.find((reason) => reason.category === "CITY")!
        .evidence[0].url,
      "https://store.rocketlane.com/policies/contact-information",
    );
  } finally {
    const latest = (await profiles.get())!;
    await profiles.save({ ...current.data, expectedRevision: latest.revision });
  }
});

test("stale claim sources lose company-fit points even when the company identity is fresh", async () => {
  const company = await client.startup.findUniqueOrThrow({
    where: { slug: "drdroid" },
  });
  const sources = company.sources as {
    reviewedOn: string;
    supports: string[];
  }[];
  const before = (await repository.detail("drdroid-dipesh-mittal"))!;
  try {
    await client.startup.update({
      where: { slug: company.slug },
      data: {
        sources: sources.map((source) => ({
          ...source,
          reviewedOn: "2020-01-01",
        })),
      },
    });
    const after = (await repository.detail("drdroid-dipesh-mittal"))!;
    assert.equal(after.match.fitPoints, 0);
    assert.equal(after.match.sharedPoints, before.match.sharedPoints);
  } finally {
    await client.startup.update({
      where: { slug: company.slug },
      data: { sources: company.sources! },
    });
  }
});

test("one invalid source does not erase independent valid company evidence", async () => {
  const company = await client.startup.findUniqueOrThrow({
    where: { slug: "drdroid" },
  });
  const before = (await repository.detail("drdroid-dipesh-mittal"))!;
  try {
    await client.startup.update({
      where: { slug: company.slug },
      data: {
        sources: [
          ...(company.sources as object[]),
          { url: "javascript:bad", reviewedOn: "2026-12-05" },
        ],
      },
    });
    const after = (await repository.detail("drdroid-dipesh-mittal"))!;
    assert.deepEqual(after.match, before.match);
  } finally {
    await client.startup.update({
      where: { slug: company.slug },
      data: { sources: company.sources! },
    });
  }
});

test("closed or stale companies are excluded from list and direct profiles", async () => {
  const company = await client.startup.findUniqueOrThrow({
    where: { slug: "drdroid" },
  });
  try {
    for (const patch of [
      { sourceStatus: "Closed" },
      { sourceReviewedAt: new Date("2020-01-01") },
      { sourceReviewedAt: new Date("2027-01-01") },
    ]) {
      await client.startup.update({
        where: { slug: company.slug },
        data: {
          sourceStatus: company.sourceStatus,
          sourceReviewedAt: company.sourceReviewedAt,
          ...patch,
        },
      });
      assert.equal(await repository.detail("drdroid-dipesh-mittal"), null);
      assert.ok(
        !(await repository.list({ pageSize: 50 })).items.some(
          (item) => item.founder.company.slug === "drdroid",
        ),
      );
    }
  } finally {
    await client.startup.update({
      where: { slug: company.slug },
      data: {
        sourceStatus: company.sourceStatus,
        sourceReviewedAt: company.sourceReviewedAt,
      },
    });
  }
});

test("representative real-sample scenarios favour supported connections and stay neutral on unknown skills", async () => {
  const profiles = createProfileRepository(client),
    current = (await profiles.get())!;
  const neutral = {
    ...current.data,
    interests: [],
    education: [],
    experience: [],
    preferredSectors: [],
    preferredLocations: [],
    skills: ["React", "TypeScript"],
  };
  const scenarios = [
    {
      patch: {
        experience: [
          { company: "Freshworks", title: "Engineer", description: "" },
        ],
      },
      top: "rocketlane-srikrishnan-ganesan",
      category: "ORGANISATION",
    },
    {
      patch: {
        education: [{ institution: "ISB", degree: "", fieldOfStudy: "" }],
      },
      top: "infinity-sidharth-choraria",
      category: "EDUCATION",
    },
  ];
  try {
    for (const scenario of scenarios) {
      const latest = (await profiles.get())!;
      await profiles.save({
        ...neutral,
        ...scenario.patch,
        expectedRevision: latest.revision,
      });
      const list = await repository.list();
      assert.equal(list.items[0].founder.id, scenario.top);
      assert.ok(
        list.items[0].reasons.some(
          (reason) => reason.category === scenario.category,
        ),
      );
    }
    const latest = (await profiles.get())!;
    await profiles.save({ ...neutral, expectedRevision: latest.revision });
    const unknown = await repository.list({ pageSize: 50 });
    assert.equal(unknown.relevant, 0);
    assert.equal(unknown.exploratory, unknown.total);
  } finally {
    const latest = (await profiles.get())!;
    await profiles.save({ ...current.data, expectedRevision: latest.revision });
  }
});
