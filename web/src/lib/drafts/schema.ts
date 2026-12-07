import { z } from "zod";
import { profileSchema } from "../profile/schema";
import {
  evidenceSchema,
  founderIdSchema,
  rankedFounderSchema,
} from "../matching/schema";

export const draftIdSchema = z.uuid();
export const modelStatusSchema = z.object({
  available: z.boolean(),
  busy: z.boolean().default(false),
  model: z.string(),
  digest: z.string().nullable(),
  message: z.string(),
});
export const toneSchema = z.enum(["PROFESSIONAL", "WARM"]);
const subject = z
  .string()
  .trim()
  .min(1, "Add a subject")
  .max(200)
  .refine(
    (text) => !/[\r\n\u0000-\u001f\u007f]/.test(text),
    "Use a single-line subject",
  );
const body = z
  .string()
  .trim()
  .min(1, "Add an email body")
  .max(6000)
  .refine(
    (text) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text),
    "Remove unsupported control characters",
  );
export const generateDraftSchema = z
  .object({
    requestId: draftIdSchema,
    founderId: founderIdSchema,
    expectedProfileRevision: z.number().int().positive(),
    tone: toneSchema.default("PROFESSIONAL"),
    mode: z.enum(["LOCAL_AI", "EVIDENCE"]).default("LOCAL_AI"),
  })
  .strict();
export const editDraftSchema = z
  .object({ subject, body, expectedRevision: z.number().int().positive() })
  .strict();
export const usedFactSchema = z.object({
  label: z.string(),
  text: z.string(),
  origin: z.enum(["PROFILE", "SHARED_BACKGROUND", "COMPANY_FIT"]),
  sources: z.array(evidenceSchema),
});
export type UsedFact = z.output<typeof usedFactSchema>;
export const snapshotSchema = z
  .object({
    version: z.literal(1),
    profile: profileSchema.omit({ email: true }),
    profileRevision: z.number().int().positive(),
    match: rankedFounderSchema,
    algorithmVersion: z.string(),
    capturedAt: z.iso.datetime(),
    usedFacts: z.array(usedFactSchema),
    plan: z
      .object({
        opening: z.enum(["DIRECT", "CURIOUS"]),
        subject: z.enum(["INTRODUCTION", "ROLE"]),
        reasonCategories: z
          .array(
            z.enum([
              "EDUCATION",
              "ORGANISATION",
              "INTEREST",
              "TOPIC",
              "SECTOR",
              "CITY",
            ]),
          )
          .max(2),
        includeSkills: z.boolean(),
        projectIndex: z.number().int().min(-1).max(9),
        closing: z.enum(["CONVERSATION", "CONTRIBUTION"]),
      })
      .strict(),
  })
  .strict();
export type DraftSnapshot = z.output<typeof snapshotSchema>;
export const contextStatusSchema = z.enum([
  "CURRENT",
  "PROFILE_CHANGED",
  "EVIDENCE_CHANGED",
  "FOUNDER_UNAVAILABLE",
  "PROFILE_MISSING",
]);
export const draftSchema = z
  .object({
    id: draftIdSchema,
    founderId: founderIdSchema,
    profileRevision: z.number().int().positive(),
    subject,
    body,
    generatedSubject: subject,
    generatedBody: body,
    tone: toneSchema,
    generator: z.enum(["EVIDENCE_TEMPLATE", "OLLAMA_PLAN"]),
    generatorVersion: z.string(),
    model: z.string().nullable(),
    modelDigest: z.string().nullable(),
    contextHash: z.string(),
    snapshot: snapshotSchema,
    revision: z.number().int().positive(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    edited: z.boolean(),
    contextStatus: contextStatusSchema,
    currentProfileRevision: z.number().int().positive().nullable(),
  })
  .strict();
export type SavedDraft = z.output<typeof draftSchema>;
export const draftResponseSchema = z.object({ draft: draftSchema }).strict();
export const draftQuerySchema = z
  .object({
    founderId: founderIdSchema.optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();
export const draftSummarySchema = draftSchema
  .pick({
    id: true,
    founderId: true,
    subject: true,
    tone: true,
    createdAt: true,
    updatedAt: true,
    revision: true,
    edited: true,
    contextStatus: true,
  })
  .extend({ founderName: z.string(), companyName: z.string() });
export const draftListSchema = z.object({
  items: z.array(draftSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
});
export type DraftList = z.output<typeof draftListSchema>;
