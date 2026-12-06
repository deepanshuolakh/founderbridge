import assert from "node:assert/strict";
import { test } from "node:test";
import { profileSchema } from "../src/lib/profile/schema";
import {
  compareMatches,
  isFresh,
  scoreFounder,
} from "../src/lib/matching/rank";
import {
  cityKey,
  institutionKey,
  normalise,
  topicKey,
} from "../src/lib/matching/normalise";
import type { Candidate } from "../src/lib/matching/schema";

const reviewed = "2026-12-05T00:00:00.000Z";
const profile = profileSchema.parse({
  name: "Test learner",
  email: "",
  headline: "",
  location: "Mumbai",
  bio: "",
  targetRole: "Engineering intern",
  workMode: "REMOTE",
  skills: ["React"],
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
  experience: [{ company: "MSFT", title: "Volunteer", description: "" }],
  projects: [],
});
function candidate(patch: Partial<Candidate> = {}): Candidate {
  return {
    id: "example-founder",
    name: "Example Founder",
    role: "Founder",
    bio: "",
    sourceNotes: null,
    sourceUrl: "https://example.com/team",
    sourceReviewedAt: reviewed,
    sources: [],
    facts: [
      {
        id: "education",
        kind: "EDUCATION",
        value: "IIT Delhi",
        detail: "Institution listed; degree and dates are unknown.",
        sourceUrl: "https://example.com/education",
        sourceReviewedAt: reviewed,
        fresh: true,
      },
      {
        id: "employment",
        kind: "EMPLOYMENT",
        value: "Microsoft",
        detail: "Consulting relationship, not a claim of permanent employment.",
        sourceUrl: "https://example.com/work",
        sourceReviewedAt: reviewed,
        fresh: true,
      },
      {
        id: "interest",
        kind: "INTEREST",
        value: "Making games",
        detail: "Explicit personal interest.",
        sourceUrl: "https://example.com/interests",
        sourceReviewedAt: reviewed,
        fresh: true,
      },
    ],
    company: {
      slug: "example",
      name: "Example",
      website: "https://example.com",
      city: "Bengaluru",
      location: "Bengaluru, India",
      indiaConnection: "INDIA_OFFICE",
      sector: "Developer tools",
      topics: ["Developer tools"],
      summary: "Builds developer tools",
      selectionReason: "Editorial selection",
      sourceNotes: null,
      sourceUrl: "https://example.com/product",
      sourceReviewedAt: reviewed,
      sources: [
        {
          url: "https://example.com/product",
          reviewedAt: reviewed,
          note: "Official product description",
          kind: "COMPANY",
          supports: ["product"],
          fresh: true,
        },
        {
          url: "https://example.com/contact",
          reviewedAt: reviewed,
          note: "Official India office address",
          kind: "COMPANY",
          supports: ["indiaPresence"],
          fresh: true,
        },
      ],
    },
    ...patch,
  };
}
test("all supported categories sum to 100 with individual evidence and separated company fit", () => {
  const match = scoreFounder(profile, candidate());
  assert.equal(match.points, 100);
  assert.equal(match.sharedPoints, 80);
  assert.equal(match.fitPoints, 20);
  assert.equal(match.reasons.length, 6);
  assert.ok(
    match.reasons.every(
      (reason) =>
        reason.evidence.length && reason.userFact && reason.catalogFact,
    ),
  );
  assert.match(
    match.reasons.find((reason) => reason.category === "ORGANISATION")!
      .explanation,
    /Consulting relationship/,
  );
  assert.match(
    match.reasons.find((reason) => reason.category === "CITY")!.explanation,
    /does not establish the founder's residence/,
  );
});
test("duplicate facts and repeated profile entries cannot inflate category scores", () => {
  const founder = candidate();
  founder.facts.push(...founder.facts);
  const match = scoreFounder(
    {
      ...profile,
      education: [...profile.education, ...profile.education],
      interests: [...profile.interests, ...profile.interests],
    },
    founder,
  );
  assert.equal(match.points, 100);
  assert.equal(new Set(match.reasons.map((reason) => reason.category)).size, 6);
});
test("company topics are not fabricated as shared founder skills or personal interests", () => {
  const founder = candidate({ facts: [] });
  const match = scoreFounder(profile, founder);
  assert.equal(match.sharedPoints, 0);
  assert.equal(match.fitPoints, 20);
  assert.ok(match.reasons.every((reason) => reason.group === "COMPANY_FIT"));
  assert.match(
    match.reasons.find((reason) => reason.category === "TOPIC")!.explanation,
    /not evidence that the founder shares/,
  );
});
test("missing data, bio keyword bait and unrelated skills add no shared connections", () => {
  const founder = candidate({
    facts: [],
    bio: "IIT Delhi Microsoft React Making games",
  });
  const match = scoreFounder(
    {
      ...profile,
      preferredSectors: [],
      preferredLocations: [],
      interests: [],
      skills: ["React"],
    },
    founder,
  );
  assert.equal(match.points, 0);
  assert.deepEqual(match.reasons, []);
});
test("previously founding a company is not silently treated as past employment", () => {
  const founder = candidate();
  founder.facts = founder.facts.filter((fact) => fact.kind !== "EMPLOYMENT");
  founder.facts.push({ ...candidate().facts[1], kind: "FOUNDED_COMPANY" });
  assert.equal(
    scoreFounder(profile, founder).reasons.some(
      (reason) => reason.category === "ORGANISATION",
    ),
    false,
  );
});
test("stale facts cannot produce personal overlap even when the entity identity remains fresh", () => {
  const founder = candidate();
  founder.facts = founder.facts.map((fact) => ({ ...fact, fresh: false }));
  assert.equal(scoreFounder(profile, founder).sharedPoints, 0);
});
test("aliases preserve campus, company and programming-language distinctions", () => {
  assert.equal(
    institutionKey("Indian Institute of Technology Delhi"),
    institutionKey("IIT Delhi"),
  );
  assert.notEqual(institutionKey("IIT Delhi"), institutionKey("IIT Bombay"));
  assert.notEqual(
    institutionKey("BITS Pilani"),
    institutionKey("Birla Institute of Technology"),
  );
  assert.equal(cityKey("Bangalore"), cityKey("Bengaluru"));
  assert.equal(topicKey("Artificial intelligence"), topicKey("AI"));
  assert.notEqual(normalise("C++"), normalise("C"));
  assert.notEqual(normalise("C#"), normalise("C++"));
});
test("no saved profile gives exploratory results rather than a fabricated match", () => {
  const match = scoreFounder(null, candidate());
  assert.equal(match.points, 0);
  assert.deepEqual(match.reasons, []);
});
test("role, current city and remote preferences do not imply unverified hiring suitability", () => {
  const first = scoreFounder(profile, candidate());
  const second = scoreFounder(
    {
      ...profile,
      targetRole: "CEO",
      location: "Bengaluru",
      workMode: "ONSITE",
    },
    candidate(),
  );
  assert.deepEqual(first, second);
});
test("ties use shared evidence then stable name and ID order", () => {
  const a = scoreFounder(profile, candidate({ name: "B Founder", id: "b" }));
  const b = scoreFounder(profile, candidate({ name: "A Founder", id: "a" }));
  assert.equal([a, b].sort(compareMatches)[0].founder.id, "a");
  assert.ok(
    compareMatches(
      { ...a, points: 20, sharedPoints: 20, fitPoints: 0 },
      { ...b, points: 20, sharedPoints: 0, fitPoints: 20 },
    ) < 0,
  );
  assert.ok(
    compareMatches(
      { ...a, founder: { ...a.founder, name: "Same", id: "a" } },
      { ...a, founder: { ...a.founder, name: "Same", id: "b" } },
    ) < 0,
  );
});
test("freshness accepts the 90-day boundary, rejects future dates and invalid dates", () => {
  const now = new Date("2026-12-06T12:00:00Z");
  assert.equal(isFresh(new Date(now.getTime() - 90 * 86_400_000), now), true);
  assert.equal(
    isFresh(new Date(now.getTime() - 90 * 86_400_000 - 1), now),
    false,
  );
  assert.equal(isFresh(new Date(now.getTime() + 1), now), false);
  assert.equal(isFresh("invalid", now), false);
});

test("company-fit reasons cite claim-specific pages instead of an unrelated primary source", () => {
  const founder = candidate();
  founder.company.sourceUrl = "https://example.com/general";
  const match = scoreFounder(profile, founder);
  assert.equal(
    match.reasons.find((reason) => reason.category === "CITY")!.evidence[0].url,
    "https://example.com/contact",
  );
  assert.equal(
    match.reasons.find((reason) => reason.category === "TOPIC")!.evidence[0]
      .url,
    "https://example.com/product",
  );
});
test("missing or stale product evidence cannot contribute topic or sector points", () => {
  const founder = candidate();
  founder.company.sources = founder.company.sources.filter((source) =>
    source.supports?.includes("indiaPresence"),
  );
  const match = scoreFounder(profile, founder);
  assert.equal(match.fitPoints, 3);
  assert.equal(match.sharedPoints, 80);
  founder.company.sources = candidate().company.sources.map((source) => ({
    ...source,
    fresh: false,
  }));
  assert.equal(scoreFounder(profile, founder).fitPoints, 0);
});
test("a product page cannot substitute for missing company-location evidence", () => {
  const founder = candidate();
  founder.company.sources = founder.company.sources.filter((source) =>
    source.supports?.includes("product"),
  );
  const match = scoreFounder(profile, founder);
  assert.equal(match.fitPoints, 17);
  assert.equal(
    match.reasons.some((reason) => reason.category === "CITY"),
    false,
  );
});
test("common campus abbreviations resolve without merging different institutions", () => {
  assert.equal(institutionKey("IIT-D"), institutionKey("IIT Delhi"));
  assert.equal(
    institutionKey("ISB"),
    institutionKey("Indian School of Business"),
  );
  assert.notEqual(institutionKey("IIT-D"), institutionKey("IIT-B"));
  assert.notEqual(institutionKey("IIT-M"), institutionKey("IIT Delhi"));
});
