import type { PrismaClient } from "../../generated/prisma/client";
import { LOCAL_PROFILE_ID, toProfileDto } from "../profile/repository";
import { httpsUrl, sourceSchema } from "../startups/dataset";
import {
  ALGORITHM_VERSION,
  compareMatches,
  isFresh,
  scoreFounder,
} from "./rank";
import { cityKey, normalise } from "./normalise";
import {
  candidateSchema,
  matchQuerySchema,
  type Candidate,
  type MatchQuery,
} from "./schema";

const include = {
  startup: true,
  facts: {
    orderBy: [
      { kind: "asc" as const },
      { value: "asc" as const },
      { id: "asc" as const },
    ],
  },
};
function sourceList(raw: unknown, now: Date) {
  if (!Array.isArray(raw)) return [];
  // One malformed source must not erase other independently valid evidence.
  return raw.flatMap((value) => {
    const parsed = sourceSchema.safeParse(value);
    if (!parsed.success) return [];
    const source = parsed.data;
    return [
      {
        url: source.url,
        reviewedAt: new Date(source.reviewedOn).toISOString(),
        note: source.note,
        kind: source.kind,
        supports: source.supports,
        fresh: isFresh(source.reviewedOn, now),
      },
    ];
  });
}

export async function readMatchingSnapshot(
  reader: Pick<PrismaClient, "profile" | "founder">,
  now: Date,
) {
  const profileRow = await reader.profile.findUnique({
    where: { id: LOCAL_PROFILE_ID },
  });
  const rows = await reader.founder.findMany({
    where: { startup: { countryCode: "IN" } },
    include,
    orderBy: { id: "asc" },
  });
  const profile = profileRow ? toProfileDto(profileRow) : null;
  const candidates: Candidate[] = [];
  for (const row of rows) {
    const company = row.startup;
    if (
      company.reviewStatus !== "READY" ||
      !["active", "official website observed"].includes(
        normalise(company.sourceStatus),
      ) ||
      !isFresh(company.sourceReviewedAt, now) ||
      !isFresh(row.sourceReviewedAt, now)
    )
      continue;
    if (
      ![company.sourceUrl, company.website, row.sourceUrl].every(
        (url) => httpsUrl.safeParse(url).success,
      )
    )
      continue;
    candidates.push(
      candidateSchema.parse({
        id: row.id,
        name: row.name,
        role: row.role,
        bio: row.bio,
        sourceNotes: row.sourceNotes,
        sourceUrl: row.sourceUrl,
        sourceReviewedAt: row.sourceReviewedAt.toISOString(),
        sources: sourceList(row.sources, now),
        facts: row.facts
          .filter((fact) => httpsUrl.safeParse(fact.sourceUrl).success)
          .map((fact) => ({
            id: fact.id,
            kind: fact.kind,
            value: fact.value,
            detail: fact.detail,
            sourceUrl: fact.sourceUrl,
            sourceReviewedAt: fact.sourceReviewedAt.toISOString(),
            fresh: isFresh(fact.sourceReviewedAt, now),
          })),
        company: {
          slug: company.slug,
          name: company.name,
          website: company.website,
          city: company.city,
          location: company.location,
          indiaConnection: company.indiaConnection,
          sector: company.sector,
          topics: Array.isArray(company.topics)
            ? company.topics.filter(
                (item): item is string => typeof item === "string",
              )
            : [],
          summary: company.summary,
          selectionReason: company.selectionReason,
          sourceNotes: company.sourceNotes,
          sourceUrl: company.sourceUrl,
          sourceReviewedAt: company.sourceReviewedAt.toISOString(),
          sources: sourceList(company.sources, now),
        },
      }),
    );
  }
  const summary = profile
    ? {
        name: profile.data.name,
        targetRole: profile.data.targetRole,
        workMode: profile.data.workMode,
        revision: profile.revision,
        updatedAt: profile.updatedAt,
      }
    : null;
  const ranked = candidates
    .map((candidate) => scoreFounder(profile?.data ?? null, candidate))
    .sort(compareMatches);
  return {
    profile: summary,
    profileRecord: profile,
    ranked,
    excluded: rows.length - candidates.length,
    evaluatedAt: now.toISOString(),
    algorithmVersion: ALGORITHM_VERSION,
  };
}

export function createMatchingRepository(
  client: PrismaClient,
  clock: () => Date = () => new Date(),
) {
  const snapshot = () =>
    client.$transaction((tx) => readMatchingSnapshot(tx, clock()));

  return {
    async list(input: Partial<MatchQuery> = {}) {
      const query = matchQuerySchema.parse(input);
      const state = await snapshot();
      const filtered = state.ranked.filter(
        ({ founder, points, sharedPoints }) =>
          (!query.sector || founder.company.sector === query.sector) &&
          (!query.city ||
            cityKey(founder.company.city ?? "") === cityKey(query.city)) &&
          (query.relevantOnly !== "true" || points > 0) &&
          (query.connection !== "supported" || points > 0) &&
          (query.connection !== "shared" || sharedPoints > 0) &&
          (!query.q ||
            normalise(
              [
                founder.name,
                founder.role,
                founder.company.name,
                founder.company.summary,
              ].join(" "),
            ).includes(normalise(query.q))),
      );
      // Score the complete eligible pool before filtering and pagination.
      return {
        profile: state.profile,
        items: filtered.slice(
          (query.page - 1) * query.pageSize,
          query.page * query.pageSize,
        ),
        total: filtered.length,
        totalPages: Math.ceil(filtered.length / query.pageSize),
        page: query.page,
        pageSize: query.pageSize,
        eligible: state.ranked.length,
        excluded: state.excluded,
        relevant: filtered.filter((match) => match.points > 0).length,
        sharedConnections: filtered.filter((match) => match.sharedPoints > 0)
          .length,
        companyFits: filtered.filter(
          (match) => match.sharedPoints === 0 && match.fitPoints > 0,
        ).length,
        exploratory: filtered.filter((match) => match.points === 0).length,
        cities: [
          ...new Set(
            state.ranked
              .map((match) => match.founder.company.city)
              .filter((city): city is string => Boolean(city)),
          ),
        ].sort(),
        sectors: [
          ...new Set(state.ranked.map((match) => match.founder.company.sector)),
        ].sort(),
        evaluatedAt: state.evaluatedAt,
        algorithmVersion: state.algorithmVersion,
      };
    },
    async detail(id: string) {
      const state = await snapshot();
      const match = state.ranked.find((item) => item.founder.id === id);
      return match
        ? {
            profile: state.profile,
            match,
            evaluatedAt: state.evaluatedAt,
            algorithmVersion: state.algorithmVersion,
          }
        : null;
    },
  };
}
