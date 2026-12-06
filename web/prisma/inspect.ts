import "dotenv/config";
import { createDatabaseClient } from "../src/lib/db/client";
import { createStartupRepository } from "../src/lib/startups/repository";

const client = createDatabaseClient();
try {
  const repository = createStartupRepository(client);
  const summary = await repository.summary();
  console.log(
    `Startups: ${summary.startups} | Founders: ${summary.founders} | Known founder emails: ${summary.knownEmails}`,
  );
  console.table(summary.sectors);
  console.table(summary.cities);
  console.log(
    `Typed facts: ${summary.facts} | Email candidates: ${summary.candidates} | Review holds: ${summary.reviewRequired}`,
  );
  console.table(
    (
      await repository.search({
        pageSize: 100,
        includeReviewRequired: true,
        includeStale: true,
      })
    ).items.map((startup) => ({
      startup: startup.name,
      location: startup.location,
      sector: startup.sector,
      founder: startup.founders.map((founder) => founder.name).join(", "),
      source: startup.sourceUrl,
    })),
  );
} catch (error) {
  console.error("Database inspection failed:", error);
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
