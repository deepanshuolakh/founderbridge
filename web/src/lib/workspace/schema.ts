import { z } from "zod";
import { contextStatusSchema } from "../drafts/schema";
import { attemptStatusSchema, outcomeSchema } from "../outreach/schema";

const count = z.number().int().nonnegative();
export const workspaceSchema = z.object({
  profile: z
    .object({
      name: z.string(),
      targetRole: z.string(),
      revision: z.number().int().positive(),
    })
    .nullable(),
  catalog: z.object({
    companies: count,
    founders: count,
    facts: count,
    eligible: count,
    withheld: count,
    sharedMatches: count,
    identityOnly: count,
  }),
  drafts: z.object({
    total: count,
    current: count,
    needsReview: count,
    recent: z.array(
      z.object({
        id: z.uuid(),
        subject: z.string(),
        contextStatus: contextStatusSchema,
        revision: z.number().int().positive(),
        updatedAt: z.iso.datetime(),
      }),
    ),
  }),
  tests: z.object({
    total: count,
    accepted: count,
    failed: count,
    sending: count,
    unknown: count,
    inboxConfirmed: count,
    recent: z.array(
      z.object({
        id: z.uuid(),
        founderName: z.string(),
        companyName: z.string(),
        status: attemptStatusSchema,
        outcome: outcomeSchema,
        createdAt: z.iso.datetime(),
      }),
    ),
  }),
  evaluatedAt: z.iso.datetime(),
});
export type Workspace = z.output<typeof workspaceSchema>;
