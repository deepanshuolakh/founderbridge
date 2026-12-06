import type { PrismaClient } from "../../generated/prisma/client";
import { readMatchingSnapshot } from "../matching/repository";
import { INTERRUPTED_AFTER_MS, isInterruptedSend } from "../outreach/status";
import { workspaceSchema } from "./schema";

export function createWorkspaceRepository(
  client: PrismaClient,
  clock = () => new Date(),
) {
  return {
    async get() {
      const now = clock();
      return client.$transaction(async (tx) => {
        const state = await readMatchingSnapshot(tx, now);
        const [
          companies,
          facts,
          totalDrafts,
          recentDrafts,
          sendBuckets,
          interruptedCount,
          recentSends,
        ] = await Promise.all([
          tx.startup.count({ where: { countryCode: "IN" } }),
          tx.founderFact.count({
            where: { founder: { startup: { countryCode: "IN" } } },
          }),
          tx.emailDraft.count(),
          tx.emailDraft.findMany({
            orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
            take: 3,
            select: {
              id: true,
              subject: true,
              revision: true,
              updatedAt: true,
            },
          }),
          tx.sendAttempt.groupBy({
            by: ["status", "outcome"],
            _count: { _all: true },
          }),
          tx.sendAttempt.count({
            where: {
              status: "SENDING",
              createdAt: {
                lte: new Date(now.getTime() - INTERRUPTED_AFTER_MS),
              },
            },
          }),
          tx.sendAttempt.findMany({
            orderBy: [{ createdAt: "desc" }, { id: "asc" }],
            take: 3,
            select: {
              id: true,
              founderName: true,
              companyName: true,
              status: true,
              outcome: true,
              createdAt: true,
            },
          }),
        ]);
        const effective = recentSends.map((row) => ({
          ...row,
          status: isInterruptedSend(row, now) ? "UNKNOWN" : row.status,
        }));
        const countStatus = (status: string) =>
          sendBuckets
            .filter((row) => row.status === status)
            .reduce((count, row) => count + row._count._all, 0);
        return workspaceSchema.parse({
          profile: state.profile
            ? {
                name: state.profile.name,
                targetRole: state.profile.targetRole,
                revision: state.profile.revision,
              }
            : null,
          catalog: {
            companies,
            facts,
            founders: state.ranked.length + state.excluded,
            eligible: state.ranked.length,
            withheld: state.excluded,
            sharedMatches: state.ranked.filter(
              (match) => match.sharedPoints > 0,
            ).length,
          },
          drafts: {
            total: totalDrafts,
            recent: recentDrafts.map((row) => ({
              ...row,
              updatedAt: row.updatedAt.toISOString(),
            })),
          },
          tests: {
            total: sendBuckets.reduce(
              (count, row) => count + row._count._all,
              0,
            ),
            accepted: countStatus("ACCEPTED"),
            failed: countStatus("FAILED"),
            sending: countStatus("SENDING") - interruptedCount,
            unknown: countStatus("UNKNOWN") + interruptedCount,
            inboxConfirmed: sendBuckets
              .filter((row) => row.outcome === "INBOX_CONFIRMED")
              .reduce((count, row) => count + row._count._all, 0),
            recent: effective.map((row) => ({
              ...row,
              createdAt: row.createdAt.toISOString(),
            })),
          },
          evaluatedAt: now.toISOString(),
        });
      });
    },
  };
}
