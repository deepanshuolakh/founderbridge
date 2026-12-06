import type {
  PrismaClient,
  SendAttempt as StoredAttempt,
  OutreachEvent,
} from "../../generated/prisma/client";
import { readMatchingSnapshot } from "../matching/repository";
import { draftContextStatus } from "../drafts/repository";
import { readGmailConfig, type GmailConfig } from "./config";
import { sendGmailTest, type MailSender, type MailResult } from "./mail";
import { INTERRUPTED_AFTER_MS, isInterruptedSend } from "./status";
import {
  attemptSchema,
  attemptSummarySchema,
  outreachQuerySchema,
  savedEmailSchema,
  sendTestSchema,
  updateOutreachSchema,
  type SendTestInput,
} from "./schema";

export class OutreachError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
type Row = StoredAttempt & { events: OutreachEvent[] };
const include = { events: { orderBy: { id: "asc" as const } } };
function dto(row: Row, now: Date) {
  const interrupted = isInterruptedSend(row, now);
  return attemptSchema.parse({
    ...row,
    status: interrupted ? "UNKNOWN" : row.status,
    errorCode: interrupted ? "INTERRUPTED" : row.errorCode,
    interrupted,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    events: row.events.map((event) => ({
      ...event,
      id: String(event.id),
      createdAt: event.createdAt.toISOString(),
    })),
  });
}
function checkIntent(
  row: StoredAttempt,
  draftId: string,
  input: SendTestInput,
) {
  if (
    row.draftId !== draftId ||
    row.draftRevision !== input.expectedDraftRevision ||
    row.recipient !== input.expectedRecipient.trim().toLowerCase()
  )
    throw new OutreachError(
      "This request ID belongs to a different test. Refresh before continuing.",
      409,
    );
}
export function createOutreachRepository(
  client: PrismaClient,
  options: {
    clock?: () => Date;
    config?: () => GmailConfig;
    sender?: MailSender;
  } = {},
) {
  const clock = options.clock ?? (() => new Date());
  const config = options.config ?? readGmailConfig;
  const sender = options.sender ?? sendGmailTest;
  async function get(id: string) {
    const row = await client.sendAttempt.findUnique({ where: { id }, include });
    return row ? dto(row, clock()) : null;
  }
  return {
    get,
    async send(draftId: string, raw: unknown) {
      const input = sendTestSchema.parse(raw);
      // A retry is a read, even after a restart or loss of the SMTP acknowledgement.
      const existing = await client.sendAttempt.findUnique({
        where: { id: input.requestId },
        include,
      });
      if (existing) {
        checkIntent(existing, draftId, input);
        return dto(existing, clock());
      }
      const mailConfig = config();
      if (input.expectedRecipient.trim().toLowerCase() !== mailConfig.user)
        throw new OutreachError(
          "The configured test inbox changed. Refresh and review it before sending.",
          409,
        );
      const claim = await client.$transaction(async (tx) => {
        const prior = await tx.sendAttempt.findUnique({
          where: { id: input.requestId },
          include,
        });
        if (prior) {
          checkIntent(prior, draftId, input);
          return { row: prior, dispatch: false };
        }
        const draft = await tx.emailDraft.findUnique({
          where: { id: draftId },
        });
        if (!draft) throw new OutreachError("Draft not found.", 404);
        if (draft.revision !== input.expectedDraftRevision)
          throw new OutreachError(
            "This draft changed. Load and review the latest saved version before sending.",
            409,
          );
        const dispatchKey = `${draftId}:${draft.revision}`;
        const previous = await tx.sendAttempt.findUnique({
          where: { dispatchKey },
          include,
        });
        if (previous) return { row: previous, dispatch: false };
        const now = clock();
        const state = await readMatchingSnapshot(tx, now);
        if (draftContextStatus(draft, state) !== "CURRENT")
          throw new OutreachError(
            "The background, founder or evidence changed. Create and review a current draft before sending a test.",
            409,
          );
        const email = savedEmailSchema.parse({
          subject: draft.subject,
          body: draft.body,
        });
        const match = state.ranked.find(
          (item) => item.founder.id === draft.founderId,
        )!;
        const recent = await tx.sendAttempt.count({
          where: { createdAt: { gt: new Date(now.getTime() - 3600000) } },
        });
        if (recent >= 5)
          throw new OutreachError(
            "The workspace limit is five test attempts per hour. Please try later.",
            429,
          );
        if (
          await tx.sendAttempt.count({
            where: {
              status: "SENDING",
              createdAt: { gt: new Date(now.getTime() - INTERRUPTED_AFTER_MS) },
            },
          })
        )
          throw new OutreachError(
            "Another test is in progress. Check the tracker before starting another.",
            429,
          );
        const row = await tx.sendAttempt.create({
          data: {
            id: input.requestId,
            draftId,
            draftRevision: draft.revision,
            dispatchKey,
            founderName: match.founder.name,
            companyName: match.founder.company.name,
            sender: mailConfig.user,
            recipient: mailConfig.user,
            subject: `[Proofr self-test] ${email.subject}`,
            body: `Proofr assignment self-test.\nIntended founder: ${match.founder.name} at ${match.founder.company.name}.\nThis test is addressed only to your own inbox. The founder was not contacted.\n\n--- Reviewed draft ---\n\n${email.body}`,
            contextHash: draft.contextHash,
            messageId: `<proofr-${input.requestId}@${mailConfig.user.split("@")[1]}>`,
            status: "SENDING",
            createdAt: now,
            updatedAt: now,
            events: { create: { kind: "REVIEWED", createdAt: now } },
          },
          include,
        });
        return { row, dispatch: true };
      });
      if (!claim.dispatch) return dto(claim.row, clock());
      // Persist the reservation first. Never keep a write transaction open on SMTP.
      let result: MailResult;
      try {
        result = await sender(claim.row, mailConfig);
      } catch {
        result = { status: "UNKNOWN", errorCode: "DELIVERY_UNCERTAIN" };
      }
      const now = clock();
      const completed = await client.$transaction(async (tx) =>
        tx.sendAttempt.update({
          where: { id: claim.row.id },
          data: {
            status: result.status,
            errorCode: result.errorCode,
            finishedAt: now,
            dispatchKey:
              result.status === "FAILED" ? null : claim.row.dispatchKey,
            revision: { increment: 1 },
            updatedAt: now,
            events: {
              create: { kind: `SMTP_${result.status}`, createdAt: now },
            },
          },
          include,
        }),
      );
      return dto(completed, now);
    },
    async update(id: string, raw: unknown) {
      const input = updateOutreachSchema.parse(raw);
      return client.$transaction(async (tx) => {
        const row = await tx.sendAttempt.findUnique({ where: { id }, include });
        if (!row) throw new OutreachError("Test record not found.", 404);
        if (row.revision !== input.expectedRevision)
          throw new OutreachError(
            "This record changed. Reload it before saving your notes.",
            409,
          );
        const current = dto(row, clock());
        if (
          input.outcome !== "NOT_RECORDED" &&
          !["ACCEPTED", "UNKNOWN"].includes(current.status)
        )
          throw new OutreachError(
            "Inbox outcomes can be recorded only after acceptance or an uncertain send. Notes can still be saved.",
            422,
          );
        if (row.notes === input.notes && row.outcome === input.outcome)
          return current;
        const now = clock();
        const updated = await tx.sendAttempt.updateMany({
          where: { id, revision: input.expectedRevision },
          data: {
            notes: input.notes,
            outcome: input.outcome,
            revision: { increment: 1 },
            updatedAt: now,
          },
        });
        if (updated.count !== 1)
          throw new OutreachError(
            "This record changed. Reload it before saving your notes.",
            409,
          );
        await tx.outreachEvent.create({
          data: {
            attemptId: id,
            kind: "USER_UPDATE",
            outcome: input.outcome,
            notes: input.notes,
            createdAt: now,
          },
        });
        const saved = await tx.sendAttempt.findUniqueOrThrow({
          where: { id },
          include,
        });
        return dto(saved, now);
      });
    },
    async list(raw: unknown = {}) {
      const input = outreachQuerySchema.parse(raw),
        now = clock();
      const boundary = new Date(now.getTime() - INTERRUPTED_AFTER_MS);
      const where = {
        ...(input.draftId ? { draftId: input.draftId } : {}),
        ...(input.status === "UNKNOWN"
          ? {
              OR: [
                { status: "UNKNOWN" },
                { status: "SENDING", createdAt: { lte: boundary } },
              ],
            }
          : input.status === "SENDING"
            ? { status: "SENDING", createdAt: { gt: boundary } }
            : input.status
              ? { status: input.status }
              : {}),
      };
      return client.$transaction(async (tx) => {
        const total = await tx.sendAttempt.count({ where });
        const rows = await tx.sendAttempt.findMany({
          where,
          include,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          skip: (input.page - 1) * 10,
          take: 10,
        });
        return {
          items: rows.map((row) => attemptSummarySchema.parse(dto(row, now))),
          total,
          page: input.page,
          totalPages: Math.ceil(total / 10),
        };
      });
    },
  };
}
