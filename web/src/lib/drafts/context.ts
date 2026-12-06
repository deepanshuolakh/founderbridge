import { createHash } from "node:crypto";
import type { ProfileDto } from "../profile/schema";
import type { RankedFounder } from "../matching/schema";

export function generationContext(
  profile: ProfileDto,
  match: RankedFounder,
  algorithmVersion: string,
) {
  // The email address is not needed for drafting or sent to a model.
  const profileData = Object.fromEntries(
    Object.entries(profile.data).filter(([key]) => key !== "email"),
  ) as Omit<ProfileDto["data"], "email">;
  const context = {
    profile: profileData,
    profileRevision: profile.revision,
    match,
    algorithmVersion,
  };
  return {
    context,
    hash: createHash("sha256").update(JSON.stringify(context)).digest("hex"),
  };
}
