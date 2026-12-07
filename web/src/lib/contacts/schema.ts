import { z } from "zod";
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .refine((v) => !/[\u0000-\u001f\u007f]/.test(v));
const linkedin = (kind: "company" | "in") =>
  z
    .string()
    .url()
    .max(2048)
    .refine((value) => {
      const u = new URL(value);
      return (
        u.protocol === "https:" &&
        !u.username &&
        !u.password &&
        /^(?:[a-z]{2,3}\.)?(?:www\.)?linkedin\.com$/i.test(u.hostname) &&
        u.pathname.startsWith(`/${kind}/`)
      );
    });
export const contactSchema = z
  .object({
    company: text(180),
    companyLinkedin: linkedin("company"),
    person: text(120),
    role: text(300),
    linkedin: linkedin("in"),
    emails: z.array(z.email().max(254)).max(4),
    page: z.number().int().min(1).max(500),
    notes: text(500),
  })
  .strict();
export const contactFileSchema = z
  .object({
    version: z.literal(1),
    sourceName: text(180),
    sourceSha256: z.string().regex(/^[a-f0-9]{64}$/),
    importedOn: z.iso.date(),
    visibility: z.enum(["PUBLIC_SAMPLE", "PRIVATE_IMPORT"]).optional(),
    records: z.array(contactSchema).min(1).max(10000),
  })
  .strict();
export type ContactFile = z.output<typeof contactFileSchema>;
export const querySchema = z
  .object({
    q: z.string().trim().max(120).default(""),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    kind: z.enum(["ALL", "FOUNDER"]).default("ALL"),
  })
  .strict();
export const isFounderRole = (role: string) => /\bfounder\b/i.test(role);
export function queryContacts(file: ContactFile | null, raw: unknown) {
  const query = querySchema.parse(raw);
  const needle = query.q.toLocaleLowerCase();
  const records = file?.records ?? [];
  const filtered = records.filter(
    (r) =>
      (query.kind !== "FOUNDER" || isFounderRole(r.role)) &&
      (!needle ||
        [r.company, r.person, r.role, ...r.emails]
          .join(" ")
          .toLocaleLowerCase()
          .includes(needle)),
  );
  return {
    dataset: file?.visibility ?? "PRIVATE_IMPORT",
    source: file
      ? { name: file.sourceName, importedOn: file.importedOn }
      : null,
    status: "USER_SUPPLIED_UNVERIFIED" as const,
    companies: new Set(
      records.map((r) =>
        r.companyLinkedin.toLowerCase().split("?")[0].replace(/\/$/, ""),
      ),
    ).size,
    contacts: records.length,
    emailEntries: records.reduce((sum, r) => sum + r.emails.length, 0),
    total: filtered.length,
    page: query.page,
    totalPages: Math.ceil(filtered.length / 20),
    items: filtered.slice((query.page - 1) * 20, query.page * 20),
  };
}
export const contactListSchema = z.object({
  dataset: z.enum(["PUBLIC_SAMPLE", "PRIVATE_IMPORT"]),
  source: z.object({ name: z.string(), importedOn: z.string() }).nullable(),
  status: z.literal("USER_SUPPLIED_UNVERIFIED"),
  companies: z.number(),
  contacts: z.number(),
  emailEntries: z.number(),
  total: z.number(),
  page: z.number(),
  totalPages: z.number(),
  items: z.array(contactSchema),
});
