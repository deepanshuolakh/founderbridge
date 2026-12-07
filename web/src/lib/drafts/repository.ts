import type {
  EmailDraft,
  PrismaClient,
  Prisma,
} from "../../generated/prisma/client";
import { readMatchingSnapshot } from "../matching/repository";
import { LOCAL_PROFILE_ID } from "../profile/repository";
import { generationContext } from "./context";
import { generateEvidenceDraft, GENERATOR_VERSION } from "./generate";
import { defaultPlan } from "./plan";
import { planWithOllama } from "./ollama";
import {
  draftSchema,
  draftQuerySchema,
  editDraftSchema,
  generateDraftSchema,
  snapshotSchema,
  type SavedDraft,
} from "./schema";

type State = Awaited<ReturnType<typeof readMatchingSnapshot>>;
export class DraftError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export function draftContextStatus(
  row: Pick<EmailDraft, "founderId" | "profileRevision" | "contextHash">,
  state: State,
): SavedDraft["contextStatus"] {
  if (!state.profileRecord) return "PROFILE_MISSING";
  const match = state.ranked.find((item) => item.founder.id === row.founderId);
  if (!match) return "FOUNDER_UNAVAILABLE";
  if (state.profileRecord.revision !== row.profileRevision)
    return "PROFILE_CHANGED";
  return generationContext(state.profileRecord, match, state.algorithmVersion)
    .hash === row.contextHash
    ? "CURRENT"
    : "EVIDENCE_CHANGED";
}
function dto(row: EmailDraft, state: State): SavedDraft {
  return draftSchema.parse({
    id: row.id,
    founderId: row.founderId,
    profileRevision: row.profileRevision,
    subject: row.subject,
    body: row.body,
    generatedSubject: row.generatedSubject,
    generatedBody: row.generatedBody,
    tone: row.tone,
    generator: row.generator,
    generatorVersion: row.generatorVersion,
    model: row.model,
    modelDigest: row.modelDigest,
    contextHash: row.contextHash,
    snapshot: row.snapshot,
    revision: row.revision,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    edited:
      row.subject !== row.generatedSubject || row.body !== row.generatedBody,
    contextStatus: draftContextStatus(row, state),
    currentProfileRevision: state.profileRecord?.revision ?? null,
  });
}
function checkIntent(
  row: EmailDraft,
  input: ReturnType<typeof generateDraftSchema.parse>,
) {
  if (
    row.founderId !== input.founderId ||
    row.profileRevision !== input.expectedProfileRevision ||
    row.tone !== input.tone ||
    row.generator !==
      (input.mode === "LOCAL_AI" ? "OLLAMA_PLAN" : "EVIDENCE_TEMPLATE")
  )
    throw new DraftError(
      "This request ID was already used for a different draft. Start a new request.",
      409,
    );
}
export function createDraftRepository(
  client: PrismaClient,
  options: { clock?: () => Date; planner?: typeof planWithOllama } = {},
) {
  const clock = options.clock ?? (() => new Date());
  const planner = options.planner ?? planWithOllama;
  async function existing(id: string) {
    return client.$transaction(async (tx) => {
      const row = await tx.emailDraft.findUnique({ where: { id } });
      return row ? dto(row, await readMatchingSnapshot(tx, clock())) : null;
    });
  }
  return {
    get: existing,
    async generate(raw: unknown, signal?: AbortSignal) {
      if (signal?.aborted)
        throw new DraftError("Draft request cancelled.", 408);
      const input = generateDraftSchema.parse(raw);
      const prior = await client.emailDraft.findUnique({
        where: { id: input.requestId },
      });
      if (prior) {
        checkIntent(prior, input);
        return (await existing(prior.id))!;
      }
      const state = await client.$transaction((tx) =>
        readMatchingSnapshot(tx, clock()),
      );
      if (!state.profileRecord)
        throw new DraftError(
          "Save your background before creating a draft.",
          422,
        );
      if (state.profileRecord.revision !== input.expectedProfileRevision)
        throw new DraftError(
          "Your background changed. Refresh this page before creating a draft.",
          409,
        );
      const match = state.ranked.find(
        (item) => item.founder.id === input.founderId,
      );
      if (!match)
        throw new DraftError(
          "This founder is unavailable or needs a new source review.",
          404,
        );
      const prepared = generationContext(
        state.profileRecord,
        match,
        state.algorithmVersion,
      );
      const generation =
        input.mode === "LOCAL_AI"
          ? await planner(prepared.context.profile, match, undefined, signal)
          : {
              plan: defaultPlan(prepared.context.profile, match),
              generator: "EVIDENCE_TEMPLATE" as const,
              generatorVersion: GENERATOR_VERSION,
              model: null,
              modelDigest: null,
            };
      const content = generateEvidenceDraft(
        prepared.context.profile,
        match,
        input.tone,
        generation.plan,
      );
      if (content.body.split(/\s+/).length > 250)
        throw new DraftError(
          "The background text is too long for a short introduction. Shorten the name or role fields and try again.",
          422,
        );
      editDraftSchema.parse({
        subject: content.subject,
        body: content.body,
        expectedRevision: 1,
      });
      const snapshot = snapshotSchema.parse({
        version: 1,
        ...prepared.context,
        capturedAt: clock().toISOString(),
        usedFacts: content.usedFacts,
        plan: generation.plan,
      });
      // Inference runs outside the write transaction. Revalidate the full context
      // before committing, so intervening edits never produce a mismatched draft.
      return client.$transaction(async (tx) => {
        const duplicate = await tx.emailDraft.findUnique({
          where: { id: input.requestId },
        });
        const current = await readMatchingSnapshot(tx, clock());
        if (duplicate) {
          checkIntent(duplicate, input);
          return dto(duplicate, current);
        }
        const currentMatch = current.ranked.find(
          (item) => item.founder.id === input.founderId,
        );
        if (
          !current.profileRecord ||
          !currentMatch ||
          generationContext(
            current.profileRecord,
            currentMatch,
            current.algorithmVersion,
          ).hash !== prepared.hash
        )
          throw new DraftError(
            "Your background or source evidence changed during generation. Refresh and try again.",
            409,
          );
        if (signal?.aborted)
          throw new DraftError("Draft request cancelled.", 408);
        const row = await tx.emailDraft.create({
          data: {
            id: input.requestId,
            founderId: input.founderId,
            profileId: LOCAL_PROFILE_ID,
            profileRevision: input.expectedProfileRevision,
            subject: content.subject,
            body: content.body,
            generatedSubject: content.subject,
            generatedBody: content.body,
            tone: input.tone,
            generator: generation.generator,
            generatorVersion: generation.generatorVersion,
            model: generation.model,
            modelDigest: generation.modelDigest,
            contextHash: prepared.hash,
            snapshot: snapshot as unknown as Prisma.InputJsonValue,
          },
        });
        return dto(row, current);
      });
    },
    async save(id: string, raw: unknown) {
      const input = editDraftSchema.parse(raw);
      return client.$transaction(async (tx) => {
        const previous = await tx.emailDraft.findUnique({ where: { id } });
        if (!previous) throw new DraftError("Draft not found.", 404);
        if (previous.revision !== input.expectedRevision)
          throw new DraftError(
            "This draft changed in another tab. Load the latest saved version before saving.",
            409,
          );
        if (
          previous.subject !== input.subject ||
          previous.body !== input.body
        ) {
          const result = await tx.emailDraft.updateMany({
            where: { id, revision: input.expectedRevision },
            data: {
              subject: input.subject,
              body: input.body,
              revision: { increment: 1 },
            },
          });
          if (result.count !== 1)
            throw new DraftError(
              "This draft changed in another tab. Load the latest saved version before saving.",
              409,
            );
        }
        const row = await tx.emailDraft.findUniqueOrThrow({ where: { id } });
        return dto(row, await readMatchingSnapshot(tx, clock()));
      });
    },
    async list(raw: unknown = {}) {
      const input = draftQuerySchema.parse(raw);
      const where = input.founderId ? { founderId: input.founderId } : {};
      return client.$transaction(async (tx) => {
        const total = await tx.emailDraft.count({ where });
        const rows = await tx.emailDraft.findMany({
          where,
          orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
          skip: (input.page - 1) * 10,
          take: 10,
        });
        const state = await readMatchingSnapshot(tx, clock());
        const items = rows.map((row) => {
          const draft = dto(row, state);
          return {
            id: draft.id,
            founderId: draft.founderId,
            subject: draft.subject,
            tone: draft.tone,
            createdAt: draft.createdAt,
            updatedAt: draft.updatedAt,
            revision: draft.revision,
            edited: draft.edited,
            contextStatus: draft.contextStatus,
            founderName: draft.snapshot.match.founder.name,
            companyName: draft.snapshot.match.founder.company.name,
          };
        });
        return {
          items,
          total,
          page: input.page,
          totalPages: Math.ceil(total / 10),
        };
      });
    },
  };
}
