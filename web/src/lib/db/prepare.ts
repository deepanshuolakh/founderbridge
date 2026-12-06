import { mkdir, open } from "node:fs/promises";
import { dirname } from "node:path";
import { getDatabaseUrl } from "./config";

/** Bootstrap a new SQLite file without truncating an existing database. */
export async function prepareDatabaseFile(url = getDatabaseUrl()) {
  const path = getDatabaseUrl(url).slice(5);
  await mkdir(dirname(path), { recursive: true });
  const file = await open(path, "a");
  await file.close();
}
