import "dotenv/config";
import { createDatabaseClient } from "../src/lib/db/client";
import {
  importEmailResearch,
  loadEmailResearch,
} from "../src/lib/email/research";
const client = createDatabaseClient();
try {
  console.log(await importEmailResearch(client, await loadEmailResearch()));
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
