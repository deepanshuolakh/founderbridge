import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import { appRoot } from "../db/config";
import { companyDomain } from "./identity";

import { sectors } from "./taxonomy";
export { sectors } from "./taxonomy";

export const factKinds = [
  "EDUCATION",
  "EMPLOYMENT",
  "FOUNDED_COMPANY",
  "RESEARCH",
  "PROJECT",
  "INTEREST",
] as const;
const text = z.string().trim().min(1).max(2000);
const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(160);
const date = z.iso.date();
export const httpsUrl = z
  .string()
  .max(2048)
  .url()
  .refine((url) => {
    if (!URL.canParse(url)) return false;
    const parsed = new URL(url);
    return parsed.protocol === "https:" && !parsed.username && !parsed.password;
  }, "Use an HTTPS URL without credentials");
const stringList = z
  .array(text)
  .max(40)
  .refine(
    (items) =>
      new Set(items.map((item) => item.toLowerCase())).size === items.length,
    "Duplicate facts are not allowed",
  );
const sourceKind = z.enum([
  "ACCELERATOR",
  "COMPANY",
  "FOUNDER",
  "PUBLIC_INSTITUTION",
]);
export const sourceSchema = z
  .object({
    url: httpsUrl,
    kind: sourceKind,
    reviewedOn: date,
    supports: z
      .array(
        z.enum([
          "identity",
          "product",
          "indiaPresence",
          "founderIdentity",
          "founderRole",
          "background",
        ]),
      )
      .min(1),
    note: text,
  })
  .strict();
const evidence = {
  sourceUrl: httpsUrl,
  reviewedOn: date,
  sourceNotes: text.nullable(),
};
const factSchema = z
  .object({
    kind: z.enum(factKinds),
    value: text,
    detail: text,
    sourceUrl: httpsUrl,
    sourceKind,
    reviewedOn: date,
  })
  .strict();
const founderSchema = z
  .object({
    id: slug,
    name: text,
    role: text,
    bio: text,
    facts: z.array(factSchema).max(60),
    sources: z.array(sourceSchema).min(1),
    ...evidence,
  })
  .strict();
const startupSchema = z
  .object({
    slug,
    name: text,
    website: httpsUrl,
    location: text,
    city: text,
    countryCode: z.literal("IN"),
    indiaConnection: z.enum([
      "LISTED_LOCATION",
      "HEADQUARTERS",
      "INDIA_OFFICE",
    ]),
    sector: z.enum(sectors),
    topics: stringList.min(1),
    summary: text,
    selectionReason: text,
    sourceStatus: text,
    sources: z.array(sourceSchema).min(1),
    reviewStatus: z.enum(["READY", "REVIEW_REQUIRED"]),
    reviewReason: text.nullable(),
    founders: z.array(founderSchema).min(1),
    ...evidence,
  })
  .strict();

export const datasetSchema = z
  .object({
    version: z.literal(2),
    reviewedOn: date,
    scope: text,
    selectionCriteria: z
      .object({
        userPreference: text,
        rationale: text,
        personalRolePreferencesKnown: z.boolean(),
      })
      .strict(),
    startups: z.array(startupSchema).min(1).max(1000),
  })
  .strict()
  .superRefine((dataset, context) => {
    const slugs = new Set<string>(),
      domains = new Set<string>(),
      founders = new Set<string>();
    function issue(path: (string | number)[], message: string) {
      context.addIssue({ code: "custom", path, message });
    }
    dataset.startups.forEach((startup, index) => {
      const path = ["startups", index];
      if (URL.canParse(startup.website)) {
        const domain = companyDomain(startup.website);
        if (domains.has(domain))
          issue([...path, "website"], "Duplicate company domain");
        domains.add(domain);
      }
      if (slugs.has(startup.slug))
        issue([...path, "slug"], "Duplicate startup slug");
      slugs.add(startup.slug);
      if (startup.reviewStatus === "REVIEW_REQUIRED" && !startup.reviewReason)
        issue(
          [...path, "reviewReason"],
          "A review hold requires an explanation",
        );
      if (
        !startup.sources.some((source) =>
          source.supports.includes("indiaPresence"),
        )
      )
        issue([...path, "sources"], "India presence requires evidence");
      const dates = [
        startup.reviewedOn,
        ...startup.sources.map((source) => source.reviewedOn),
      ];
      startup.founders.forEach((founder, fi) => {
        const fp = [...path, "founders", fi];
        if (
          founders.has(founder.id) ||
          !founder.id.startsWith(`${startup.slug}-`)
        )
          issue(
            [...fp, "id"],
            "Founder IDs must be unique and prefixed with the startup slug",
          );
        founders.add(founder.id);
        if (
          !founder.sources.some((source) =>
            source.supports.includes("founderIdentity"),
          )
        )
          issue([...fp, "sources"], "Founder identity requires evidence");
        const facts = new Set<string>();
        for (const [i, fact] of founder.facts.entries()) {
          const key = `${fact.kind}:${fact.value.toLowerCase()}`;
          if (facts.has(key))
            issue([...fp, "facts", i], "Duplicate typed fact");
          facts.add(key);
          dates.push(fact.reviewedOn);
        }
        dates.push(
          founder.reviewedOn,
          ...founder.sources.map((source) => source.reviewedOn),
        );
      });
      if (dates.some((value) => value > dataset.reviewedOn))
        issue(
          path,
          "Record review dates cannot be later than the dataset review date",
        );
    });
  });

export type StartupDataset = z.infer<typeof datasetSchema>;
export async function loadStartupDataset() {
  return datasetSchema.parse(
    JSON.parse(
      await readFile(resolve(appRoot, "data/indian-startups.json"), "utf8"),
    ),
  );
}
