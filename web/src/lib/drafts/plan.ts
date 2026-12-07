import type { RankedFounder } from "../matching/schema";
import type { ProfileData } from "../profile/schema";
import { snapshotSchema } from "./schema";
import { relevantProjectIndex } from "./personalise";
export const planSchema = snapshotSchema.shape.plan;
export type DraftPlan = ReturnType<typeof planSchema.parse>;
export type DraftProfile = Omit<ProfileData, "email">;
export function defaultPlan(
  profile: DraftProfile,
  match: RankedFounder,
): DraftPlan {
  const shared = match.reasons.filter(
    (reason) => reason.group === "SHARED_BACKGROUND",
  );
  return {
    opening: "DIRECT",
    subject: "INTRODUCTION",
    reasonCategories: (shared.length ? shared : match.reasons)
      .slice(0, 2)
      .map((reason) => reason.category),
    includeSkills: true,
    projectIndex: relevantProjectIndex(profile.projects, match),
    closing: "CONVERSATION",
  };
}
export function validatePlan(
  input: unknown,
  profile: DraftProfile,
  match: RankedFounder,
) {
  const plan = planSchema.parse(input);
  if (match.reasons.length && plan.reasonCategories.length === 0)
    throw new Error("Model omitted available evidence");
  if (
    new Set(plan.reasonCategories).size !== plan.reasonCategories.length ||
    plan.reasonCategories.some(
      (category) =>
        !match.reasons.some((reason) => reason.category === category),
    )
  )
    throw new Error("Model selected unsupported evidence");
  const shared = match.reasons.filter(
    (reason) => reason.group === "SHARED_BACKGROUND",
  );
  if (
    shared.length &&
    !shared.some((reason) => plan.reasonCategories.includes(reason.category))
  )
    throw new Error("Model omitted available shared background");
  if (plan.projectIndex >= profile.projects.length || plan.projectIndex >= 10)
    throw new Error("Model selected an unavailable project");
  return plan;
}
