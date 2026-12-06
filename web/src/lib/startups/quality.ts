import type { StartupDataset } from "./dataset";

export function assessCatalog(
  dataset: StartupDataset,
  asOf = new Date(),
  maxAgeDays = 90,
) {
  const cutoff = asOf.getTime() - maxAgeDays * 86_400_000;
  const founders = dataset.startups.flatMap((startup) => startup.founders);
  const countBy = (values: string[]) =>
    Object.fromEntries(
      [...new Set(values)]
        .sort()
        .map((value) => [
          value,
          values.filter((item) => item === value).length,
        ]),
    );
  const reviewedAfterToday =
    dataset.reviewedOn > asOf.toISOString().slice(0, 10);
  const warnings: { subject: string; code: string; detail: string }[] = [];
  let corroboratedProducts = 0;
  for (const startup of dataset.startups) {
    if (
      startup.sources.some(
        (source) =>
          source.kind === "COMPANY" && source.supports.includes("product"),
      )
    )
      corroboratedProducts++;
    else
      warnings.push({
        subject: startup.slug,
        code: "NO_COMPANY_PRODUCT_CORROBORATION",
        detail:
          "Published directory evidence is available, but the official product page was not readable or corroborated.",
      });
    if (startup.reviewStatus === "REVIEW_REQUIRED")
      warnings.push({
        subject: startup.slug,
        code: "REVIEW_HOLD",
        detail: startup.reviewReason!,
      });
    if (new Date(startup.reviewedOn).getTime() < cutoff)
      warnings.push({
        subject: startup.slug,
        code: "STALE_REVIEW",
        detail: `Last reviewed ${startup.reviewedOn}; threshold is ${maxAgeDays} days.`,
      });
    for (const founder of startup.founders) {
      if (!founder.facts.length)
        warnings.push({
          subject: founder.id,
          code: "NO_STRUCTURED_BACKGROUND",
          detail:
            "Identity and role are sourced; additional background remains unknown.",
        });
    }
  }
  if (reviewedAfterToday)
    warnings.push({
      subject: "dataset",
      code: "FUTURE_REVIEW_DATE",
      detail:
        "Dataset claims a review date in the future; do not treat it as fresh evidence.",
    });
  const holds = dataset.startups
    .filter((startup) => startup.reviewStatus === "REVIEW_REQUIRED")
    .map((startup) => ({ slug: startup.slug, reason: startup.reviewReason }));
  return {
    snapshotVersion: dataset.version,
    reviewedOn: dataset.reviewedOn,
    companies: dataset.startups.length,
    founders: founders.length,
    typedFacts: founders.reduce(
      (count, founder) => count + founder.facts.length,
      0,
    ),
    corroboratedProducts,
    reviewRequired: holds,
    educationKnown: founders.filter((founder) =>
      founder.facts.some((fact) => fact.kind === "EDUCATION"),
    ).length,
    employmentKnown: founders.filter((founder) =>
      founder.facts.some((fact) => fact.kind === "EMPLOYMENT"),
    ).length,
    interestsKnown: founders.filter((founder) =>
      founder.facts.some((fact) => fact.kind === "INTEREST"),
    ).length,
    cities: countBy(dataset.startups.map((startup) => startup.city)),
    sectors: countBy(dataset.startups.map((startup) => startup.sector)),
    warnings,
  };
}
