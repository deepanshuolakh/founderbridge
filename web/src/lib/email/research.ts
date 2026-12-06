import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import type { PrismaClient } from "../../generated/prisma/client";
import { appRoot } from "../db/config";
import { httpsUrl } from "../startups/dataset";
import { fingerprint } from "../startups/identity";

export const emailResearchSchema = z
  .object({
    version: z.literal(1),
    reviewedOn: z.iso.date(),
    candidates: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
            startupSlug: z.string().min(1),
            founderId: z.string().min(1).nullable(),
            address: z.string().trim().email().max(254),
            contactKind: z.enum(["FOUNDER", "SHARED", "UNATTRIBUTED"]),
            discoveryStatus: z.enum(["PUBLICLY_LISTED", "INFERRED"]),
            attributionStatus: z.enum([
              "EXPLICIT",
              "NAME_MATCH",
              "SHARED",
              "UNATTRIBUTED",
            ]),
            attributionNote: z.string().trim().min(20),
            attributionSourceUrl: httpsUrl.nullable(),
            sourceUrl: httpsUrl,
            reviewedOn: z.iso.date(),
            sourcePublishedOn: z.iso.date().nullable(),
            purpose: z.string().trim().min(10),
          })
          .strict(),
      )
      .max(1000),
  })
  .strict()
  .superRefine((input, ctx) => {
    const addresses = new Set<string>(),
      ids = new Set<string>();
    input.candidates.forEach((item, index) => {
      const key = `${item.startupSlug}:${item.address.toLowerCase()}`;
      const issue = (message: string) =>
        ctx.addIssue({ code: "custom", path: ["candidates", index], message });
      if (addresses.has(key) || ids.has(item.id))
        issue("Duplicate email candidate");
      addresses.add(key);
      ids.add(item.id);
      if (item.contactKind === "FOUNDER" && !item.founderId)
        issue("Founder contact requires a founder reference");
      if (item.contactKind !== "FOUNDER" && item.founderId)
        issue(
          "Shared or unattributed contacts cannot be assigned to a founder",
        );
      if (item.contactKind === "SHARED" && item.attributionStatus !== "SHARED")
        issue("Shared inbox must retain shared attribution");
      if (
        item.contactKind === "UNATTRIBUTED" &&
        item.attributionStatus !== "UNATTRIBUTED"
      )
        issue("Unattributed contacts must retain unknown ownership");
      if (
        item.discoveryStatus === "INFERRED" &&
        item.attributionStatus === "EXPLICIT"
      )
        issue("An inferred address cannot claim confirmed ownership");
      if (
        item.contactKind === "FOUNDER" &&
        !["EXPLICIT", "NAME_MATCH"].includes(item.attributionStatus)
      )
        issue(
          "Founder attribution must be explicit or labelled as a name match",
        );
      if (item.attributionStatus === "EXPLICIT" && !item.attributionSourceUrl)
        issue("Explicit ownership requires attribution evidence");
      if (
        item.reviewedOn > input.reviewedOn ||
        (item.sourcePublishedOn && item.sourcePublishedOn > item.reviewedOn)
      )
        issue("Invalid source date order");
    });
  });

export async function loadEmailResearch() {
  return emailResearchSchema.parse(
    JSON.parse(
      await readFile(resolve(appRoot, "data/email-research.json"), "utf8"),
    ),
  );
}

export async function importEmailResearch(
  client: PrismaClient,
  input: unknown,
) {
  const data = emailResearchSchema.parse(input);
  let changed = 0;
  await client.$transaction(async (tx) => {
    for (const candidate of data.candidates) {
      const { reviewedOn, sourcePublishedOn, ...facts } = candidate;
      const record = {
        ...facts,
        domain: candidate.address.split("@")[1].toLowerCase(),
        sourceReviewedAt: new Date(`${reviewedOn}T00:00:00.000Z`),
        sourcePublishedOn: sourcePublishedOn
          ? new Date(`${sourcePublishedOn}T00:00:00.000Z`)
          : null,
      };
      const hash = fingerprint(record);
      const existing = await tx.emailCandidate.findUnique({
        where: { id: candidate.id },
      });
      if (existing && existing.sourceReviewedAt > record.sourceReviewedAt)
        throw new Error(`Refusing older contact source: ${candidate.id}`);
      if (existing?.discoveryHash === hash) continue;
      const identityChanged = existing && existing.address !== record.address;
      await tx.emailCandidate.upsert({
        where: { id: candidate.id },
        create: { ...record, discoveryHash: hash },
        // Evidence refresh preserves DNS checks unless the actual address changed.
        update: {
          ...record,
          discoveryHash: hash,
          ...(identityChanged
            ? {
                mxStatus: "NOT_CHECKED",
                mxRecords: [],
                dnsCheckedAt: null,
                dnsError: null,
                mailboxStatus: "NOT_CHECKED",
              }
            : {}),
        },
      });
      changed++;
    }
  });
  return { candidates: data.candidates.length, changed };
}
