import { z } from "zod";
import { sectors } from "@/lib/startups/taxonomy";
import type { Draft } from "./draft";

const text = (max: number) => z.string().max(max);
const rowKey = { _key: text(100).min(1) };
// A recovery draft may be incomplete or contain an invalid link. Validate its
// structure and size here; the regular profile schema validates it on save.
const draftSchema = z
  .object({
    name: text(100),
    email: text(254),
    headline: text(160),
    location: text(100),
    bio: text(2000),
    targetRole: text(120),
    workMode: z.enum(["ANY", "REMOTE", "HYBRID", "ONSITE"]),
    skills: text(1850),
    interests: text(1650),
    preferredLocations: text(1550),
    preferredSectors: z.array(z.enum(sectors)).max(sectors.length),
    education: z
      .array(
        z
          .object({
            ...rowKey,
            institution: text(160),
            degree: text(160),
            fieldOfStudy: text(160),
          })
          .strict(),
      )
      .max(10),
    experience: z
      .array(
        z
          .object({
            ...rowKey,
            company: text(160),
            title: text(160),
            description: text(1500),
          })
          .strict(),
      )
      .max(10),
    projects: z
      .array(
        z
          .object({
            ...rowKey,
            name: text(160),
            description: text(1500),
            url: text(2048),
          })
          .strict(),
      )
      .max(10),
  })
  .strict();
const recoverySchema = z
  .object({
    version: z.literal(1),
    baseRevision: z.number().int().positive().nullable(),
    updatedAt: z.iso.datetime(),
    draft: draftSchema,
  })
  .strict();
export type Recovery = z.output<typeof recoverySchema>;
export type DraftStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const KEY = "proofr.profile.draft.v1";

export function readRecovery(storage: DraftStorage): Recovery | null {
  const raw = storage.getItem(KEY);
  if (!raw || raw.length > 256 * 1024) return null;
  try {
    const result = recoverySchema.safeParse(JSON.parse(raw));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
export function writeRecovery(
  storage: DraftStorage,
  draft: Draft,
  baseRevision: number | null,
) {
  const record = recoverySchema.parse({
    version: 1,
    baseRevision,
    updatedAt: new Date().toISOString(),
    draft,
  });
  storage.setItem(KEY, JSON.stringify(record));
}
export function clearRecovery(storage: DraftStorage) {
  storage.removeItem(KEY);
}
