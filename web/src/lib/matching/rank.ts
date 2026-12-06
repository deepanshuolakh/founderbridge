import type { ProfileData } from "../profile/schema";
import {
  cityKey,
  institutionKey,
  normalise,
  organisationKey,
  topicKey,
} from "./normalise";
import type { Candidate, MatchReason, RankedFounder } from "./schema";

export const ALGORITHM_VERSION = "evidence-rules-v2";
export const WEIGHTS = {
  EDUCATION: 36,
  ORGANISATION: 28,
  INTEREST: 16,
  TOPIC: 10,
  SECTOR: 7,
  CITY: 3,
} as const;
export const MAX_REVIEW_AGE_DAYS = 90;
export function isFresh(date: string | Date, now: Date) {
  const time = new Date(date).getTime();
  return (
    Number.isFinite(time) &&
    time <= now.getTime() &&
    time >= now.getTime() - MAX_REVIEW_AGE_DAYS * 86_400_000
  );
}

export function scoreFounder(
  profile: ProfileData | null,
  founder: Candidate,
): RankedFounder {
  const reasons: MatchReason[] = [];
  if (!profile)
    return { founder, points: 0, sharedPoints: 0, fitPoints: 0, reasons };
  const facts = founder.facts.filter((fact) => fact.fresh);
  function shared(
    category: "EDUCATION" | "ORGANISATION" | "INTEREST",
    kind: string,
    inputs: string[],
    key: (value: string) => string,
    title: string,
  ) {
    for (const fact of facts.filter((item) => item.kind === kind)) {
      const input = inputs.find(
        (value) => key(value) && key(value) === key(fact.value),
      );
      if (!input) continue;
      reasons.push({
        category,
        group: "SHARED_BACKGROUND",
        points: WEIGHTS[category],
        title,
        userFact: input,
        catalogFact: fact.value,
        explanation: `You listed “${input}”. ${founder.name}'s sourced background lists “${fact.value}”. ${fact.detail}`,
        evidence: [
          {
            url: fact.sourceUrl,
            reviewedAt: fact.sourceReviewedAt,
            note: fact.detail,
          },
        ],
      });
      return; // Each category contributes once, regardless of duplicate facts.
    }
  }
  shared(
    "EDUCATION",
    "EDUCATION",
    profile.education.map((item) => item.institution),
    institutionKey,
    "Shared institution",
  );
  shared(
    "ORGANISATION",
    "EMPLOYMENT",
    profile.experience.map((item) => item.company),
    organisationKey,
    "Organisation in common",
  );
  shared(
    "INTEREST",
    "INTEREST",
    profile.interests,
    topicKey,
    "Shared personal interest",
  );
  const company = founder.company;
  // A location needs location evidence, not a generic product homepage. No
  // company-fit points are awarded when claim-specific fresh evidence is absent.
  function companyEvidence(claim: "product" | "indiaPresence") {
    const source = company.sources
      .filter((item) => item.fresh && item.supports?.includes(claim))
      .sort(
        (a, b) =>
          Number(b.kind === "COMPANY") - Number(a.kind === "COMPANY") ||
          b.reviewedAt.localeCompare(a.reviewedAt) ||
          a.url.localeCompare(b.url),
      )[0];
    return source
      ? [
          {
            ...source,
            note: `${source.note} ${claim === "product" ? "Sector and topics are editorial classifications, not personal founder skills." : "This supports a company location, not founder residence or a work arrangement."}`,
          },
        ]
      : [];
  }
  const productEvidence = companyEvidence("product");
  const locationEvidence = companyEvidence("indiaPresence");
  const alignment = [
    ...profile.interests.map((value) => ({ value, kind: "interest" })),
    ...profile.skills.map((value) => ({ value, kind: "skill" })),
  ]
    .map((input) => ({
      ...input,
      topic: company.topics.find(
        (topic) => topicKey(topic) === topicKey(input.value),
      ),
    }))
    .find((input) => input.topic);
  if (alignment?.topic && productEvidence.length)
    reasons.push({
      category: "TOPIC",
      group: "COMPANY_FIT",
      points: WEIGHTS.TOPIC,
      title: "Relevant company topic",
      userFact: alignment.value,
      catalogFact: alignment.topic,
      explanation: `Your ${alignment.kind} “${alignment.value}” aligns with the company's editorial topic “${alignment.topic}”. This is company fit, not evidence that the founder shares this skill or interest.`,
      evidence: productEvidence,
    });
  const sector = profile.preferredSectors.find(
    (value) => normalise(value) === normalise(company.sector),
  );
  if (sector && productEvidence.length)
    reasons.push({
      category: "SECTOR",
      group: "COMPANY_FIT",
      points: WEIGHTS.SECTOR,
      title: "Preferred sector",
      userFact: sector,
      catalogFact: company.sector,
      explanation: `${company.name} is catalogued under your selected sector, ${sector}. This is an editorial classification of its product.`,
      evidence: productEvidence,
    });
  const city =
    company.city &&
    profile.preferredLocations.find(
      (value) => cityKey(value) === cityKey(company.city!),
    );
  if (city && locationEvidence.length)
    reasons.push({
      category: "CITY",
      group: "COMPANY_FIT",
      points: WEIGHTS.CITY,
      title: "Preferred city",
      userFact: city,
      catalogFact: company.city!,
      explanation: `You selected ${city}. A sourced company location is ${company.location}; this does not establish the founder's residence, a vacancy, or its work arrangement.`,
      evidence: locationEvidence,
    });
  const sharedPoints = reasons
    .filter((reason) => reason.group === "SHARED_BACKGROUND")
    .reduce((sum, reason) => sum + reason.points, 0);
  const fitPoints = reasons
    .filter((reason) => reason.group === "COMPANY_FIT")
    .reduce((sum, reason) => sum + reason.points, 0);
  return {
    founder,
    points: sharedPoints + fitPoints,
    sharedPoints,
    fitPoints,
    reasons,
  };
}
export function compareMatches(a: RankedFounder, b: RankedFounder) {
  return (
    b.points - a.points ||
    b.sharedPoints - a.sharedPoints ||
    a.founder.name.localeCompare(b.founder.name, "en") ||
    a.founder.id.localeCompare(b.founder.id, "en")
  );
}
