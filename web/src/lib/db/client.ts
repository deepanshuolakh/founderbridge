import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../../generated/prisma/client";
import { getDatabaseUrl } from "./config";

export function createDatabaseClient(url = getDatabaseUrl()) {
  const adapter = new PrismaBetterSqlite3({ url: getDatabaseUrl(url) });
  return new PrismaClient({ adapter });
}
