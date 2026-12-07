import { readFile, stat, mkdir, writeFile, rename, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { contactFileSchema } from "./schema";
const defaultDirectory = () => resolve(process.cwd(), "private");
export async function readContacts(directory = defaultDirectory()) {
  const path = join(directory, "contacts.json");
  try {
    if ((await stat(path)).size > 8 * 1024 * 1024)
      throw new Error("Contact file exceeds the local limit");
    return contactFileSchema.parse(JSON.parse(await readFile(path, "utf8")));
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    )
      return null;
    throw error;
  }
}

// A clean checkout has usable source-listed contacts without the private PDF.
// An explicit private import takes precedence; malformed imports still fail
// visibly rather than silently showing a different dataset.
export async function readContactLibrary(
  directory = defaultDirectory(),
  samplePath = resolve(process.cwd(), "data/company-contacts-sample.json"),
) {
  const imported = await readContacts(directory);
  if (imported) return imported;
  if ((await stat(samplePath)).size > 8 * 1024 * 1024)
    throw new Error("Contact sample exceeds the local limit");
  return contactFileSchema.parse(
    JSON.parse(await readFile(samplePath, "utf8")),
  );
}
export async function importContacts(
  raw: unknown,
  directory = defaultDirectory(),
) {
  const data = contactFileSchema.parse(raw);
  const unique = new Map<string, (typeof data.records)[number]>();
  for (const row of data.records) {
    const canonical = (s: string) =>
      s.toLowerCase().split("?")[0].replace(/\/$/, "");
    const key = canonical(row.companyLinkedin) + "|" + canonical(row.linkedin);
    const prior = unique.get(key);
    unique.set(
      key,
      prior
        ? {
            ...prior,
            emails: [
              ...new Set(
                [...prior.emails, ...row.emails].map((e) => e.toLowerCase()),
              ),
            ].slice(0, 4),
          }
        : row,
    );
  }
  data.records = [...unique.values()];
  const json = JSON.stringify(data, null, 2);
  if (Buffer.byteLength(json) > 8 * 1024 * 1024)
    throw new Error("Contact file exceeds the local limit");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = join(directory, `contacts-${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, json, { mode: 0o600, flag: "wx" });
    await rename(temporary, join(directory, "contacts.json"));
  } finally {
    await rm(temporary, { force: true });
  }
  return data;
}
