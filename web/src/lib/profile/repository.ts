import type { PrismaClient, Profile } from "../../generated/prisma/client";
import { profileSchema, profileSaveSchema, type ProfileDto } from "./schema";

export const LOCAL_PROFILE_ID = "local";
export class ProfileConflictError extends Error {
  constructor() {
    super(
      "Your profile changed in another tab. Load the latest saved version before saving again.",
    );
  }
}
export function toProfileDto(row: Profile): ProfileDto {
  const { revision, createdAt, updatedAt, ...stored } = row;
  const data = Object.fromEntries(
    Object.entries(stored).filter(([key]) => key !== "id"),
  );
  // Validate stored JSON too: malformed records must not silently become an empty profile.
  return {
    data: profileSchema.parse(data),
    revision,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  };
}
export function createProfileRepository(client: PrismaClient) {
  return {
    async get() {
      const row = await client.profile.findUnique({
        where: { id: LOCAL_PROFILE_ID },
      });
      return row ? toProfileDto(row) : null;
    },
    async save(input: unknown) {
      const { expectedRevision, ...data } = profileSaveSchema.parse(input);
      try {
        return await client.$transaction(async (tx) => {
          if (expectedRevision === null)
            return toProfileDto(
              await tx.profile.create({
                data: { id: LOCAL_PROFILE_ID, ...data },
              }),
            );
          const result = await tx.profile.updateMany({
            where: { id: LOCAL_PROFILE_ID, revision: expectedRevision },
            data: { ...data, revision: { increment: 1 } },
          });
          if (result.count !== 1) throw new ProfileConflictError();
          return toProfileDto(
            await tx.profile.findUniqueOrThrow({
              where: { id: LOCAL_PROFILE_ID },
            }),
          );
        });
      } catch (error) {
        if (
          error &&
          typeof error === "object" &&
          "code" in error &&
          ["P2002", "P2034"].includes(String(error.code))
        )
          throw new ProfileConflictError();
        throw error;
      }
    },
  };
}
