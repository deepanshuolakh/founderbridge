import type { PrismaClient } from "../../generated/prisma/client";
import { datasetSchema, type StartupDataset } from "./dataset";
import { companyDomain, fingerprint, founderFactId } from "./identity";

function reviewedAt(day: string) {
  return new Date(`${day}T00:00:00.000Z`);
}

/** Import all reviewed facts atomically. No deletes of companies, founders or email research. */
export async function seedStartups(
  client: PrismaClient,
  input: StartupDataset,
) {
  const dataset = datasetSchema.parse(input);
  const changes = { created: 0, updated: 0, unchanged: 0 };
  await client.$transaction(
    async (tx) => {
      for (const startup of dataset.startups) {
        const { founders, reviewedOn, ...facts } = startup;
        const data = {
          ...facts,
          domain: companyDomain(startup.website),
          sourceReviewedAt: reviewedAt(reviewedOn),
        };
        const factsHash = fingerprint(data);
        const existing = await tx.startup.findUnique({
          where: { slug: startup.slug },
        });
        if (existing && existing.sourceReviewedAt > data.sourceReviewedAt)
          throw new Error(`Refusing older source snapshot for ${startup.slug}`);
        if (existing?.factsHash === factsHash) changes.unchanged++;
        else {
          await tx.startup.upsert({
            where: { slug: startup.slug },
            create: { ...data, factsHash },
            update: { ...data, factsHash },
          });
          if (existing) changes.updated++;
          else changes.created++;
        }
        for (const founder of founders) {
          const {
            reviewedOn: day,
            facts: background,
            ...founderFacts
          } = founder;
          const founderData = {
            ...founderFacts,
            startupSlug: startup.slug,
            sourceReviewedAt: reviewedAt(day),
            education: background
              .filter((item) => item.kind === "EDUCATION")
              .map((item) => item.value),
            priorOrganizations: background
              .filter((item) =>
                ["EMPLOYMENT", "FOUNDED_COMPANY", "RESEARCH"].includes(
                  item.kind,
                ),
              )
              .map((item) => item.value),
            interests: background
              .filter((item) => item.kind === "INTEREST")
              .map((item) => item.value),
          };
          const founderHash = fingerprint({ ...founderData, background });
          const previous = await tx.founder.findUnique({
            where: { id: founder.id },
          });
          if (
            previous &&
            previous.sourceReviewedAt > founderData.sourceReviewedAt
          )
            throw new Error(`Refusing older source snapshot for ${founder.id}`);
          if (previous?.factsHash === founderHash) {
            changes.unchanged++;
            continue;
          }
          await tx.founder.upsert({
            where: { id: founder.id },
            create: { ...founderData, factsHash: founderHash },
            update: { ...founderData, factsHash: founderHash },
          });
          const retainedIds: string[] = [];
          for (const item of background) {
            const { reviewedOn: factDay, ...fact } = item;
            const id = founderFactId(founder.id, item.kind, item.value);
            retainedIds.push(id);
            const priorFact = await tx.founderFact.findUnique({
              where: { id },
            });
            if (priorFact && priorFact.managedBy !== "catalog")
              throw new Error(
                `Refusing to overwrite a manually managed fact: ${id}`,
              );
            const factData = {
              ...fact,
              founderId: founder.id,
              sourceReviewedAt: reviewedAt(factDay),
              managedBy: "catalog",
            };
            await tx.founderFact.upsert({
              where: { id },
              create: { id, ...factData },
              update: factData,
            });
          }
          // Remove only superseded catalogue facts; manually added evidence survives.
          await tx.founderFact.deleteMany({
            where: {
              founderId: founder.id,
              managedBy: "catalog",
              id: { notIn: retainedIds },
            },
          });
          if (previous) changes.updated++;
          else changes.created++;
        }
      }
    },
    { timeout: 30_000 },
  );
  return {
    startups: dataset.startups.length,
    founders: dataset.startups.reduce(
      (count, startup) => count + startup.founders.length,
      0,
    ),
    checksum: fingerprint(dataset),
    ...changes,
  };
}
