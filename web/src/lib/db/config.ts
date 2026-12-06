import { resolve } from "node:path";
// npm scripts and the Next.js server run from web/. Do not resolve relative
// to import.meta.url: a bundled server module lives under .next/, not src/.
export const appRoot = resolve(process.cwd());

/** Resolve paths identically for migrations, scripts and the Next.js server. */
export function getDatabaseUrl(
  raw = process.env.DATABASE_URL ?? "file:./prisma/dev.db",
) {
  if (!raw.startsWith("file:") || !raw.slice(5).trim() || /[?#]/.test(raw)) {
    throw new Error(
      "DATABASE_URL must be a local SQLite file URL, for example file:./prisma/dev.db",
    );
  }
  return `file:${resolve(appRoot, raw.slice(5))}`;
}
