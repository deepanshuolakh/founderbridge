import { z } from "zod";
import { sectors } from "../startups/taxonomy";

const line = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(
      (value) => !/[\r\n\u0000-\u001f\u007f]/.test(value),
      "Use a single line of text",
    );
const optionalLine = (max: number) => line(max).default("");
const paragraph = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine(
      (value) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value),
      "Remove unsupported control characters",
    );
const tags = (max: number, length = 60) =>
  z
    .array(line(length).min(1))
    .max(max)
    .transform((values) => [
      ...new Map(values.map((value) => [value.toLowerCase(), value])).values(),
    ]);
const projectUrl = z
  .string()
  .trim()
  .pipe(
    z.union([
      z.literal(""),
      z
        .string()
        .url()
        .max(2048)
        .refine((value) => {
          if (!URL.canParse(value)) return false;
          const url = new URL(value);
          return (
            ["https:", "http:"].includes(url.protocol) &&
            !url.username &&
            !url.password
          );
        }, "Use an HTTP or HTTPS project link without credentials"),
    ]),
  );

export const profileSchema = z
  .object({
    name: line(100).min(2, "Enter your name (at least 2 characters)"),
    email: z
      .string()
      .trim()
      .pipe(
        z.union([
          z.literal(""),
          z.string().email("Enter a valid email address").max(254),
        ]),
      )
      .default(""),
    headline: optionalLine(160),
    location: optionalLine(100),
    bio: paragraph(2000).default(""),
    targetRole: line(120).min(2, "Tell us which role you are looking for"),
    workMode: z.enum(["ANY", "REMOTE", "HYBRID", "ONSITE"]),
    skills: tags(30).refine(
      (values) => values.length > 0,
      "Add at least one skill",
    ),
    interests: tags(20, 80),
    preferredSectors: z
      .array(z.enum(sectors))
      .max(sectors.length)
      .transform((values) => [...new Set(values)]),
    preferredLocations: tags(15, 100),
    education: z
      .array(
        z
          .object({
            institution: line(160).min(2, "Enter an institution"),
            degree: optionalLine(160),
            fieldOfStudy: optionalLine(160),
          })
          .strict(),
      )
      .max(10),
    experience: z
      .array(
        z
          .object({
            company: line(160).min(2, "Enter a company or organisation"),
            title: line(160).min(2, "Enter your role"),
            description: paragraph(1500),
          })
          .strict(),
      )
      .max(10),
    projects: z
      .array(
        z
          .object({
            name: line(160).min(2, "Enter a project name"),
            description: paragraph(1500),
            url: projectUrl,
          })
          .strict(),
      )
      .max(10),
  })
  .strict();
export const profileSaveSchema = profileSchema
  .extend({ expectedRevision: z.number().int().positive().nullable() })
  .strict();
export const profileDtoSchema = z
  .object({
    data: profileSchema,
    revision: z.number().int().positive(),
    updatedAt: z.iso.datetime(),
    createdAt: z.iso.datetime(),
  })
  .strict();
export type ProfileData = z.output<typeof profileSchema>;
export type ProfileDto = z.output<typeof profileDtoSchema>;
export type Education = ProfileData["education"][number];
export type Experience = ProfileData["experience"][number];
export type Project = ProfileData["projects"][number];

export function profileErrors(issues: z.core.$ZodIssue[]) {
  return Object.fromEntries(
    issues.map((issue) => [issue.path.join("."), issue.message]),
  );
}
