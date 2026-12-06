import { z } from "zod";
import type { PrismaClient } from "../../generated/prisma/client";
import { sectors } from "./dataset";

export const catalogQuerySchema = z
  .object({
    sector: z.enum(sectors).optional(),
    city: z.string().trim().min(1).max(100).optional(),
    query: z.string().trim().max(100).optional(),
    page: z.number().int().min(1).max(10_000).default(1),
    pageSize: z.number().int().min(1).max(100).default(20),
    includeReviewRequired: z.boolean().default(false),
    includeStale: z.boolean().default(false),
    maxAgeDays: z.number().int().min(1).max(365).default(90),
  })
  .strict();
export type CatalogQuery = z.input<typeof catalogQuerySchema>;
const details = {
  founders: {
    orderBy: { name: "asc" as const },
    include: {
      facts: { orderBy: [{ kind: "asc" as const }, { value: "asc" as const }] },
      emailCandidates: true,
    },
  },
};

export function createStartupRepository(
  client: PrismaClient,
  now: () => Date = () => new Date(),
) {
  return {
    async search(input: CatalogQuery = {}) {
      const {
        sector,
        city,
        query,
        page,
        pageSize,
        includeReviewRequired,
        includeStale,
        maxAgeDays,
      } = catalogQuerySchema.parse(input);
      const where = {
        ...(sector ? { sector } : {}),
        ...(city ? { city } : {}),
        ...(!includeReviewRequired ? { reviewStatus: "READY" } : {}),
        ...(!includeStale
          ? {
              sourceReviewedAt: {
                gte: new Date(now().getTime() - maxAgeDays * 86_400_000),
              },
            }
          : {}),
        ...(query
          ? {
              OR: [
                { name: { contains: query } },
                { summary: { contains: query } },
                { founders: { some: { name: { contains: query } } } },
              ],
            }
          : {}),
      };
      // One transaction keeps count and page consistent with the same DB snapshot.
      const [total, items] = await client.$transaction([
        client.startup.count({ where }),
        client.startup.findMany({
          where,
          include: details,
          orderBy: [{ name: "asc" }, { slug: "asc" }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
      ]);
      return {
        items,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      };
    },
    findBySlug(slug: string) {
      return client.startup.findUnique({ where: { slug }, include: details });
    },
    async summary() {
      return client.$transaction(async (tx) => {
        const [
          startups,
          founders,
          knownEmails,
          facts,
          candidates,
          reviewRequired,
        ] = await Promise.all([
          tx.startup.count(),
          tx.founder.count(),
          tx.founder.count({ where: { email: { not: null } } }),
          tx.founderFact.count(),
          tx.emailCandidate.count(),
          tx.startup.count({ where: { reviewStatus: "REVIEW_REQUIRED" } }),
        ]);
        const sectors = await tx.startup.groupBy({
          by: ["sector"],
          _count: { _all: true },
          orderBy: { sector: "asc" },
        });
        const cities = await tx.startup.groupBy({
          by: ["city"],
          _count: { _all: true },
          orderBy: { city: "asc" },
        });
        return {
          startups,
          founders,
          knownEmails,
          facts,
          candidates,
          reviewRequired,
          sectors: sectors.map((group) => ({
            sector: group.sector,
            startups: group._count._all,
          })),
          cities: cities.map((group) => ({
            city: group.city,
            startups: group._count._all,
          })),
        };
      });
    },
  };
}
