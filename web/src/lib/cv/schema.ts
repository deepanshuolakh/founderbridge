import { z } from "zod";
import { profileSchema } from "../profile/schema";
import { MAX_CV_BLOCKS, MAX_CV_TEXT } from "./limits";

export const cvFormatSchema = z.enum(["PDF", "DOCX"]);
export const cvBlockSchema = z
  .object({
    id: z.string().min(1).max(30),
    label: z.string().min(1).max(100),
    text: z.string().min(1).max(MAX_CV_TEXT),
  })
  .strict();
export const parsedCvSchema = z
  .object({
    format: cvFormatSchema,
    pages: z.number().int().positive().nullable(),
    blocks: z.array(cvBlockSchema).min(1).max(MAX_CV_BLOCKS),
    warnings: z.array(z.string().max(300)).max(30),
  })
  .strict();
export type ParsedCv = z.output<typeof parsedCvSchema>;

const evidence = {
  sourceId: z.string().min(1).max(30),
  quote: z.string().min(1).max(2000),
};
const extractedText = (max: number) => z.string().max(max);
const scalar = (max: number) =>
  z
    .object({ value: extractedText(max).min(1), ...evidence })
    .strict()
    .nullable();
// Empty optional fields mean unknown. Preferences and target role are never inferred.
export const cvModelSchema = z
  .object({
    name: scalar(100),
    email: scalar(254),
    headline: scalar(160),
    location: scalar(100),
    bio: scalar(2000),
    skills: z
      .array(
        z.object({ value: extractedText(60).min(1), ...evidence }).strict(),
      )
      .max(30),
    interests: z
      .array(
        z.object({ value: extractedText(80).min(1), ...evidence }).strict(),
      )
      .max(20),
    education: z
      .array(
        z
          .object({
            institution: extractedText(160),
            degree: extractedText(160),
            fieldOfStudy: extractedText(160),
            ...evidence,
          })
          .strict(),
      )
      .max(10),
    experience: z
      .array(
        z
          .object({
            company: extractedText(160),
            title: extractedText(160),
            description: extractedText(1000),
            ...evidence,
          })
          .strict(),
      )
      .max(10),
    projects: z
      .array(
        z
          .object({
            name: extractedText(160),
            description: extractedText(1000),
            url: extractedText(2048),
            ...evidence,
          })
          .strict(),
      )
      .max(10),
  })
  .strict();
export type CvModelOutput = z.output<typeof cvModelSchema>;
const source = z
  .object({
    id: z.string(),
    label: z.string(),
    quote: z.string().min(1).max(2000),
    note: z.string().max(300).optional(),
  })
  .strict();
const common = { id: z.string().min(1).max(40), source };
const tag = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine(
      (v) => !/[,\r\n\u0000-\u001f\u007f]/.test(v),
      "Use one item without commas or control characters.",
    );
export const cvFactSchema = z.discriminatedUnion("field", [
  z.object({
    ...common,
    field: z.literal("name"),
    value: profileSchema.shape.name,
  }),
  z.object({ ...common, field: z.literal("email"), value: z.email().max(254) }),
  z.object({
    ...common,
    field: z.literal("headline"),
    value: profileSchema.shape.headline.unwrap().min(1),
  }),
  z.object({
    ...common,
    field: z.literal("location"),
    value: profileSchema.shape.location.unwrap().min(1),
  }),
  z.object({
    ...common,
    field: z.literal("bio"),
    value: profileSchema.shape.bio.unwrap().min(1),
  }),
  z.object({ ...common, field: z.literal("skills"), value: tag(60) }),
  z.object({ ...common, field: z.literal("interests"), value: tag(80) }),
  z.object({
    ...common,
    field: z.literal("education"),
    value: profileSchema.shape.education.element,
  }),
  z.object({
    ...common,
    field: z.literal("experience"),
    value: profileSchema.shape.experience.element,
  }),
  z.object({
    ...common,
    field: z.literal("projects"),
    value: profileSchema.shape.projects.element,
  }),
]);
export type CvFact = z.output<typeof cvFactSchema>;
export const cvResultSchema = z
  .object({
    fileName: z.string().max(150),
    document: parsedCvSchema,
    facts: z.array(cvFactSchema).min(1).max(95),
    warnings: z.array(z.string().max(300)).max(40),
    model: z.string().max(100),
    modelDigest: z.string().max(200),
    version: z.literal("cv-evidence-v1"),
  })
  .strict();
export type CvResult = z.output<typeof cvResultSchema>;
