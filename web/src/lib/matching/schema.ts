import { z } from "zod";
import { sectors } from "../startups/taxonomy";

export const matchQuerySchema = z
  .object({
    q: z.string().trim().max(100).default(""),
    sector: z.union([z.literal(""), z.enum(sectors)]).default(""),
    city: z.string().trim().max(100).default(""),
    relevantOnly: z.enum(["true", "false"]).default("false"),
    connection: z.enum(["all", "supported", "shared"]).default("all"),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();
export type MatchQuery = z.output<typeof matchQuerySchema>;
export const founderIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(200);
export const evidenceSchema = z.object({
  url: z.string().url(),
  reviewedAt: z.iso.datetime(),
  note: z.string(),
  kind: z.string().optional(),
  supports: z.array(z.string()).optional(),
  fresh: z.boolean().optional(),
});
export const factSchema = z.object({
  id: z.string(),
  kind: z.string(),
  value: z.string(),
  detail: z.string(),
  sourceUrl: z.string().url(),
  sourceReviewedAt: z.iso.datetime(),
  fresh: z.boolean(),
});
export const candidateSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  bio: z.string(),
  sourceNotes: z.string().nullable(),
  sourceUrl: z.string().url(),
  sourceReviewedAt: z.iso.datetime(),
  facts: z.array(factSchema),
  sources: z.array(evidenceSchema),
  company: z.object({
    slug: z.string(),
    name: z.string(),
    website: z.string().url(),
    city: z.string().nullable(),
    location: z.string(),
    indiaConnection: z.string(),
    sector: z.string(),
    topics: z.array(z.string()),
    summary: z.string(),
    selectionReason: z.string(),
    sourceNotes: z.string().nullable(),
    sourceUrl: z.string().url(),
    sourceReviewedAt: z.iso.datetime(),
    sources: z.array(evidenceSchema),
  }),
});
export type Candidate = z.output<typeof candidateSchema>;
export const reasonSchema = z.object({
  category: z.enum([
    "EDUCATION",
    "ORGANISATION",
    "INTEREST",
    "TOPIC",
    "SECTOR",
    "CITY",
  ]),
  group: z.enum(["SHARED_BACKGROUND", "COMPANY_FIT"]),
  points: z.number().int().nonnegative(),
  title: z.string(),
  explanation: z.string(),
  userFact: z.string(),
  catalogFact: z.string(),
  evidence: z.array(evidenceSchema).min(1),
});
export type MatchReason = z.output<typeof reasonSchema>;
export const rankedFounderSchema = z.object({
  founder: candidateSchema,
  points: z.number().int().min(0).max(100),
  sharedPoints: z.number().int(),
  fitPoints: z.number().int(),
  reasons: z.array(reasonSchema),
});
export type RankedFounder = z.output<typeof rankedFounderSchema>;
export const profileSummarySchema = z.object({
  name: z.string(),
  targetRole: z.string(),
  workMode: z.string(),
  revision: z.number().int(),
  updatedAt: z.iso.datetime(),
});
export const matchResponseSchema = z.object({
  profile: profileSummarySchema.nullable(),
  items: z.array(rankedFounderSchema),
  total: z.number().int(),
  totalPages: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
  eligible: z.number().int(),
  excluded: z.number().int(),
  relevant: z.number().int(),
  sharedConnections: z.number().int(),
  companyFits: z.number().int(),
  exploratory: z.number().int(),
  cities: z.array(z.string()),
  sectors: z.array(z.string()),
  evaluatedAt: z.iso.datetime(),
  algorithmVersion: z.string(),
});
export type MatchResponse = z.output<typeof matchResponseSchema>;
export const founderResponseSchema = z.object({
  profile: profileSummarySchema.nullable(),
  match: rankedFounderSchema,
  evaluatedAt: z.iso.datetime(),
  algorithmVersion: z.string(),
});
export type FounderResponse = z.output<typeof founderResponseSchema>;
