import assert from "node:assert/strict";
import { test } from "node:test";
import { containsValue, extractCv, groundCv } from "../src/lib/cv/model";
import {
  cvModelSchema,
  type CvModelOutput,
  type ParsedCv,
} from "../src/lib/cv/schema";

const document: ParsedCv = {
  format: "PDF",
  pages: 1,
  warnings: [],
  blocks: [
    {
      id: "p1",
      label: "PDF page 1",
      text: "Aarav Shah\naarav@example.com\nSkills: TypeScript, C++\nExample Institute, BTech\nCampus Board: Built a student platform. https://example.com/project",
    },
  ],
};
const evidence = { sourceId: "p1", quote: "Skills: TypeScript, C++" };
const blank: CvModelOutput = {
  name: null,
  email: null,
  headline: null,
  location: null,
  bio: null,
  skills: [],
  interests: [],
  education: [],
  experience: [],
  projects: [],
};
const output: CvModelOutput = {
  ...blank,
  name: { value: "Aarav Shah", sourceId: "p1", quote: "Aarav Shah" },
  skills: [{ value: "C++", ...evidence }],
};
test("grounding checks each value against a quote in its referenced source", () => {
  const result = groundCv(
    {
      ...output,
      skills: [
        ...output.skills,
        { value: "C", ...evidence },
        { value: "Python", ...evidence },
        { value: "TypeScript", sourceId: "p99", quote: "TypeScript" },
      ],
    },
    document,
  );
  assert.deepEqual(
    result.facts.map((f) => f.value),
    ["Aarav Shah", "C++"],
  );
  assert.match(result.warnings[0], /3 suggestion/);
  assert.equal(containsValue("C++ programmer", "C"), false);
  assert.equal(containsValue("Aarav Shah", "Aarav"), true);
  assert.equal(containsValue("algorithms", "AI"), false);
});
test("unsupported records, rewritten descriptions and invalid URLs are rejected", () => {
  const result = groundCv(
    {
      ...output,
      education: [
        {
          institution: "Example Institute",
          degree: "Bachelor of Technology",
          fieldOfStudy: "",
          sourceId: "p1",
          quote: "Example Institute, BTech",
        },
      ],
      projects: [
        {
          name: "Campus Board",
          description: "Scaled to 1 million users",
          url: "https://example.com/project",
          sourceId: "p1",
          quote:
            "Campus Board: Built a student platform. https://example.com/project",
        },
      ],
    },
    document,
  );
  assert.equal(result.facts.length, 2);
  assert.match(result.warnings[0], /2 suggestion/);
  assert.throws(
    () => groundCv(blank, document),
    /No supported profile details/,
  );
  assert.equal(
    cvModelSchema.safeParse({ ...blank, targetRole: "CEO" }).success,
    false,
  );
});
test("local extraction uses constrained JSON and only loopback endpoints", async () => {
  const calls: string[] = [];
  const fetcher: typeof fetch = async (url, init) => {
    calls.push(String(url));
    if (String(url).endsWith("tags"))
      return Response.json({
        models: [{ name: "qwen3:4b-instruct", digest: "sha256:test" }],
      });
    const body = JSON.parse(String(init?.body));
    assert.equal(body.think, false);
    assert.equal(body.options.temperature, 0);
    assert.ok(body.format.properties.education);
    assert.doesNotMatch(JSON.stringify(body.format), /maxLength/);
    assert.match(body.messages[0].content, /UNTRUSTED/);
    return Response.json({
      done: true,
      message: { content: JSON.stringify(output) },
    });
  };
  const result = await extractCv(document, undefined, fetcher);
  assert.equal(result.facts.length, 2);
  assert.equal(result.modelDigest, "sha256:test");
  assert.deepEqual(calls, [
    "http://127.0.0.1:11434/api/tags",
    "http://127.0.0.1:11434/api/chat",
  ]);
});
test("unavailable, malformed, and cancelled model requests fail clearly without invented fallback", async () => {
  await assert.rejects(
    extractCv(document, undefined, async () => {
      throw new Error("private details");
    }),
    /Start the local model/,
  );
  const fetcher: typeof fetch = async (url) =>
    String(url).endsWith("tags")
      ? Response.json({
          models: [{ name: "qwen3:4b-instruct", digest: "test" }],
        })
      : Response.json({ done: false, message: { content: "invalid" } });
  await assert.rejects(
    extractCv(document, undefined, fetcher),
    /could not finish a valid extraction/,
  );
  await assert.rejects(
    extractCv(document, AbortSignal.abort(), fetcher),
    /cancelled/,
  );
});

test("literal grouped tags are split and individually evidence-checked", () => {
  const result = groundCv(
    { ...blank, skills: [{ value: "TypeScript, C++", ...evidence }] },
    document,
  );
  assert.deepEqual(
    result.facts.map((f) => f.value),
    ["TypeScript", "C++"],
  );
  assert.equal(result.warnings.length, 0);
});

test("grouped model tags cannot overflow supported review capacities", () => {
  const entries = Array.from(
    { length: 30 },
    (_, i) => `Skill${i}A, Skill${i}B`,
  );
  const text = entries.join("\n");
  const input: CvModelOutput = {
    ...blank,
    skills: entries.map((value) => ({ value, quote: value, sourceId: "p1" })),
  };
  const result = groundCv(input, {
    ...document,
    blocks: [{ id: "p1", label: "PDF page 1", text }],
  });
  assert.equal(result.facts.length, 30);
  assert.match(result.warnings[0], /30 suggestion/);
});
