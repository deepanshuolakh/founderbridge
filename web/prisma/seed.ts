import "dotenv/config";
import { createDatabaseClient } from "../src/lib/db/client";
import { loadStartupDataset } from "../src/lib/startups/dataset";
import { seedStartups } from "../src/lib/startups/seed";

const client = createDatabaseClient();
try {
  const result = await seedStartups(client, await loadStartupDataset());
  console.log(
    `Seeded ${result.startups} startups and ${result.founders} founders. Existing email research was preserved.`,
  );
  console.log(
    `Created: ${result.created} | Updated: ${result.updated} | Unchanged: ${result.unchanged} | Snapshot SHA-256: ${result.checksum}`,
  );
} catch (error) {
  console.error("Database seed failed:", error);
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
