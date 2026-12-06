import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { createDatabaseClient } from "../src/lib/db/client";
import { appRoot } from "../src/lib/db/config";
import { prepareDatabaseFile } from "../src/lib/db/prepare";
import {
  createProfileHandlers,
  MAX_PROFILE_BYTES,
} from "../src/lib/profile/http";
import { createProfileRepository } from "../src/lib/profile/repository";
import { profileSchema } from "../src/lib/profile/schema";

let directory: string;
let databaseUrl: string;
let client: ReturnType<typeof createDatabaseClient>;
let handlers: ReturnType<typeof createProfileHandlers>;
const data = {
  name: "  Test Learner  ",
  email: "learner@example.com",
  headline: "Engineering student",
  location: "Pune",
  bio: "I’m building tools.\nLearning every day.",
  targetRole: "Full-stack engineering intern",
  workMode: "REMOTE",
  skills: [" React ", "TypeScript", "react"],
  interests: ["Open source"],
  preferredSectors: ["Developer tools"],
  preferredLocations: ["Pune", "Bengaluru"],
  education: [
    {
      institution: "Example College",
      degree: "B.Tech",
      fieldOfStudy: "Computer Science",
    },
  ],
  experience: [
    {
      company: "Example organisation",
      title: "Volunteer",
      description: "Built a website",
    },
  ],
  projects: [
    {
      name: "Community map",
      url: "https://example.com/project",
      description: "Designed and implemented the app",
    },
  ],
};
const request = (body: unknown, extra: HeadersInit = {}) =>
  new Request("http://localhost:3000/api/profile", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
      ...extra,
    },
    body: JSON.stringify(body),
  });

before(async () => {
  directory = await mkdtemp(join(tmpdir(), "proofr-profile-test-"));
  databaseUrl = `file:${join(directory, "profile.db")}`;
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
  handlers = createProfileHandlers(createProfileRepository(client));
});
after(async () => {
  if (client) await client.$disconnect();
  if (directory) await rm(directory, { recursive: true, force: true });
});

test("profile validation trims text, deduplicates skills and preserves factual Unicode text", () => {
  const parsed = profileSchema.parse(data);
  assert.equal(parsed.name, "Test Learner");
  assert.deepEqual(parsed.skills, ["react", "TypeScript"]);
  assert.equal(parsed.bio, data.bio);
  assert.deepEqual(parsed.projects, data.projects);
});
test("invalid or unsafe project URLs return validation errors without throwing", () => {
  for (const url of [
    "bad url",
    "javascript:alert(1)",
    "file:///tmp/test",
    "https://user:secret@example.com",
  ]) {
    assert.equal(
      profileSchema.safeParse({
        ...data,
        projects: [{ ...data.projects[0], url }],
      }).success,
      false,
    );
  }
});
test("required fields, collection limits and unknown properties are enforced", () => {
  for (const patch of [
    { name: " " },
    { targetRole: "" },
    { skills: [] },
    { skills: ["a".repeat(61)] },
    { skills: Array.from({ length: 31 }, (_, i) => `Skill ${i}`) },
    { education: [{ institution: "" }] },
    { workMode: "somewhere" },
    { preferredSectors: ["Invented"] },
    { id: "someone-else" },
    { revision: 100 },
    { bio: "bad\u0000text" },
  ])
    assert.equal(profileSchema.safeParse({ ...data, ...patch }).success, false);
});
test("new workspace is empty; create, edit and reload survive a new database connection", async () => {
  const initial = await handlers.GET(
    new Request("http://localhost:3000/api/profile"),
  );
  assert.equal(initial.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await initial.json(), { profile: null });
  const created = await handlers.PUT(
    request({ ...data, expectedRevision: null }),
  );
  assert.equal(created.status, 200);
  const first = (await created.json()).profile;
  assert.equal(first.revision, 1);
  const updated = await handlers.PUT(
    request({
      ...first.data,
      headline: "Updated headline",
      expectedRevision: first.revision,
    }),
  );
  assert.equal(updated.status, 200);
  const second = (await updated.json()).profile;
  assert.equal(second.revision, 2);
  assert.equal(second.createdAt, first.createdAt);
  const anotherClient = createDatabaseClient(databaseUrl);
  try {
    assert.deepEqual(
      await createProfileRepository(anotherClient).get(),
      second,
    );
  } finally {
    await anotherClient.$disconnect();
  }
});
test("stale edits and duplicate first saves cannot overwrite a saved profile", async () => {
  const before = await createProfileRepository(client).get();
  for (const expectedRevision of [null, 1]) {
    const response = await handlers.PUT(
      request({ ...data, name: "Unwanted overwrite", expectedRevision }),
    );
    assert.equal(response.status, 409);
  }
  assert.deepEqual(await createProfileRepository(client).get(), before);
});
test("two tabs saving the same revision produce one winner and one conflict", async () => {
  const repository = createProfileRepository(client);
  const current = (await repository.get())!;
  const responses = await Promise.all(
    ["Tab one", "Tab two"].map((headline) =>
      handlers.PUT(
        request({
          ...current.data,
          headline,
          expectedRevision: current.revision,
        }),
      ),
    ),
  );
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [200, 409],
  );
  assert.equal((await repository.get())?.revision, current.revision + 1);
});
test("invalid input returns field errors without modifying the saved record", async () => {
  const before = await createProfileRepository(client).get();
  const response = await handlers.PUT(
    request({ ...data, skills: [], expectedRevision: before!.revision }),
  );
  assert.equal(response.status, 422);
  assert.ok((await response.json()).fields.skills);
  assert.equal(
    (
      await handlers.PUT(
        request({ ...data, id: "other", expectedRevision: before!.revision }),
      )
    ).status,
    422,
  );
  assert.deepEqual(await createProfileRepository(client).get(), before);
});
test("cross-origin, cross-site and non-local profile access is rejected", async () => {
  assert.equal(
    (await handlers.PUT(request({}, { Origin: "https://untrusted.example" })))
      .status,
    403,
  );
  assert.equal(
    (await handlers.PUT(request({}, { "Sec-Fetch-Site": "cross-site" })))
      .status,
    403,
  );
  assert.equal(
    (await handlers.GET(new Request("https://public.example/api/profile")))
      .status,
    403,
  );
  assert.equal(
    (
      await handlers.GET(
        new Request("http://localhost:3000/api/profile", {
          headers: { Origin: "https://untrusted.example" },
        }),
      )
    ).status,
    403,
  );
});

test("loopback origin comparison uses the original Host after Next.js URL normalisation", async () => {
  const response = await handlers.GET(
    new Request("http://localhost:3000/api/profile", {
      headers: { Host: "127.0.0.1:3000", Origin: "http://127.0.0.1:3000" },
    }),
  );
  assert.equal(response.status, 200);
  for (const headers of [
    { Host: "untrusted.example", Origin: "http://untrusted.example" },
    { Host: "localhost:3000", Origin: "http://127.0.0.1:3000" },
    { Host: "localhost:3000", Origin: "http://localhost:4000" },
    { Host: "localhost:3000/anything", Origin: "http://localhost:3000" },
  ])
    assert.equal(
      (
        await handlers.GET(
          new Request("http://localhost:3000/api/profile", { headers }),
        )
      ).status,
      403,
    );
});
test("malformed JSON, wrong content type and large streamed bodies have clear status codes", async () => {
  assert.equal(
    (
      await handlers.PUT(
        new Request("http://localhost:3000/api/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: "{",
        }),
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await handlers.PUT(
        new Request("http://localhost:3000/api/profile", {
          method: "PUT",
          body: "hello",
        }),
      )
    ).status,
    415,
  );
  // No content-length header: the reader must enforce the byte limit itself.
  assert.equal(
    (
      await handlers.PUT(
        request({ content: "x".repeat(MAX_PROFILE_BYTES + 1) }),
      )
    ).status,
    413,
  );
});
test("database failures return safe errors and cannot masquerade as an empty profile", async () => {
  const failing = createProfileHandlers({
    get: async () => {
      throw new Error("private database path");
    },
    save: async () => {
      throw new Error("private database path");
    },
  });
  const get = await failing.GET(
    new Request("http://localhost:3000/api/profile"),
  );
  assert.equal(get.status, 500);
  assert.equal(
    JSON.stringify(await get.json()).includes("private database path"),
    false,
  );
  const put = await failing.PUT(request({ ...data, expectedRevision: null }));
  assert.equal(put.status, 500);
  assert.match((await put.json()).error, /edits are still here/);
});

test("optional email and project links tolerate whitespace without altering their meaning", () => {
  const parsed = profileSchema.parse({
    ...data,
    email: "   ",
    projects: [{ ...data.projects[0], url: " https://example.com/project " }],
  });
  assert.equal(parsed.email, "");
  assert.equal(parsed.projects[0].url, "https://example.com/project");
});

test("a valid Unicode profile with all optional rows fits the HTTP body limit", async () => {
  const repository = createProfileRepository(client);
  const current = (await repository.get())!;
  const large = {
    ...current.data,
    bio: "学".repeat(2000),
    education: Array.from({ length: 10 }, () => ({
      institution: "学".repeat(160),
      degree: "学".repeat(160),
      fieldOfStudy: "学".repeat(160),
    })),
    experience: Array.from({ length: 10 }, () => ({
      company: "学".repeat(160),
      title: "学".repeat(160),
      description: "学".repeat(1500),
    })),
    projects: Array.from({ length: 10 }, () => ({
      name: "学".repeat(160),
      description: "学".repeat(1500),
      url: "https://example.com/" + "a".repeat(2000),
    })),
  };
  assert.equal(profileSchema.safeParse(large).success, true);
  const input = { ...large, expectedRevision: current.revision };
  assert.ok(Buffer.byteLength(JSON.stringify(input)) > 64 * 1024);
  assert.ok(Buffer.byteLength(JSON.stringify(input)) < MAX_PROFILE_BYTES);
  const response = await handlers.PUT(request(input));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).profile.data, large);
});
