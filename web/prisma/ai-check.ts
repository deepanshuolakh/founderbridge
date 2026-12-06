import { createDatabaseClient } from "../src/lib/db/client";
import { createMatchingRepository } from "../src/lib/matching/repository";
import { scoreFounder } from "../src/lib/matching/rank";
import { profileSchema } from "../src/lib/profile/schema";
import { planWithOllama } from "../src/lib/drafts/ollama";
import { generateEvidenceDraft } from "../src/lib/drafts/generate";
const client = createDatabaseClient();
try {
  const detail = await createMatchingRepository(client).detail(
    "drdroid-dipesh-mittal",
  );
  if (!detail)
    throw new Error(
      "The smoke-test founder is unavailable; review the catalog setup.",
    );
  // Fictional test background, used in memory only. No profile or draft is saved.
  const profile = profileSchema
    .omit({ email: true })
    .parse({
      name: "Local model check",
      headline: "",
      location: "",
      bio: "",
      targetRole: "Engineering intern",
      workMode: "ANY",
      skills: ["TypeScript"],
      interests: ["Game development"],
      preferredSectors: [],
      preferredLocations: [],
      education: [{ institution: "IIT Delhi", degree: "", fieldOfStudy: "" }],
      experience: [],
      projects: [],
    });
  const match = scoreFounder({ ...profile, email: "" }, detail.match.founder);
  const started = Date.now();
  const result = await planWithOllama(profile, match);
  const content = generateEvidenceDraft(
    profile,
    match,
    "PROFESSIONAL",
    result.plan,
  );
  console.log(
    JSON.stringify(
      {
        model: result.model,
        digest: result.modelDigest,
        milliseconds: Date.now() - started,
        plan: result.plan,
        words: content.body.split(/\s+/).length,
        subject: content.subject,
        body: content.body,
      },
      null,
      2,
    ),
  );
} catch (error) {
  console.error(
    error instanceof Error ? error.message : "Local model check failed.",
  );
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
