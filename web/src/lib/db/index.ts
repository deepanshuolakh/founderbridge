import "server-only";
import { createDatabaseClient } from "./client";

const globalForDb = globalThis as unknown as {
  proofrDatabase?: ReturnType<typeof createDatabaseClient>;
};

export const db = globalForDb.proofrDatabase ?? createDatabaseClient();

if (process.env.NODE_ENV !== "production") globalForDb.proofrDatabase = db;
