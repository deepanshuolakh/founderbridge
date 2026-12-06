import { z } from "zod";
import { draftIdSchema, editDraftSchema } from "../drafts/schema";

export const sendTestSchema = z
  .object({
    requestId: z.uuid(),
    expectedDraftRevision: z.number().int().positive(),
    expectedRecipient: z.email().max(254),
    reviewed: z.literal(true),
  })
  .strict();
export const outcomeSchema = z.enum([
  "NOT_RECORDED",
  "INBOX_CONFIRMED",
  "NOT_RECEIVED",
  "BOUNCED",
]);
export const updateOutreachSchema = z
  .object({
    expectedRevision: z.number().int().positive(),
    outcome: outcomeSchema,
    notes: z
      .string()
      .trim()
      .max(2000)
      .refine(
        (value) =>
          !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value),
        "Remove unsupported control characters",
      ),
  })
  .strict();
export const sendingStatusSchema = z.object({
  configured: z.boolean(),
  recipient: z.email().nullable(),
  message: z.string(),
});
export const attemptStatusSchema = z.enum([
  "SENDING",
  "ACCEPTED",
  "FAILED",
  "UNKNOWN",
]);
export const attemptSummarySchema = z.object({
  id: z.uuid(),
  draftId: draftIdSchema,
  draftRevision: z.number().int().positive(),
  founderName: z.string(),
  companyName: z.string(),
  recipient: z.email(),
  subject: z.string(),
  status: attemptStatusSchema,
  outcome: outcomeSchema,
  errorCode: z.string().nullable(),
  revision: z.number().int().positive(),
  createdAt: z.iso.datetime(),
  finishedAt: z.iso.datetime().nullable(),
  interrupted: z.boolean(),
});
export const attemptSchema = attemptSummarySchema.extend({
  sender: z.email(),
  body: z.string(),
  contextHash: z.string(),
  messageId: z.string(),
  notes: z.string(),
  updatedAt: z.iso.datetime(),
  events: z.array(
    z.object({
      id: z.string(),
      kind: z.enum([
        "REVIEWED",
        "SMTP_ACCEPTED",
        "SMTP_FAILED",
        "SMTP_UNKNOWN",
        "USER_UPDATE",
      ]),
      outcome: outcomeSchema.nullable(),
      notes: z.string().nullable(),
      createdAt: z.iso.datetime(),
    }),
  ),
});
export const attemptResponseSchema = z.object({ attempt: attemptSchema });
export const outreachQuerySchema = z
  .object({
    draftId: draftIdSchema.optional(),
    status: z.preprocess(
      (value) => (value === "" ? undefined : value),
      attemptStatusSchema.optional(),
    ),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();
export const outreachListSchema = z.object({
  items: z.array(attemptSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  totalPages: z.number().int().nonnegative(),
});
export type SendTestInput = z.output<typeof sendTestSchema>;
export type SendAttempt = z.output<typeof attemptSchema>;
export type SendingStatus = z.output<typeof sendingStatusSchema>;
export type OutreachList = z.output<typeof outreachListSchema>;
export const savedEmailSchema = editDraftSchema.omit({
  expectedRevision: true,
});
