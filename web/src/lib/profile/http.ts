import { readJsonBody, JsonRequestError as RequestError } from "../http/json";
import { privateJson as response, isLocalRequest } from "../http/local";
import { profileErrors, profileSaveSchema } from "./schema";
import {
  ProfileConflictError,
  type createProfileRepository,
} from "./repository";

// Covers the maximum supported Unicode profile, including all optional rows.
export const MAX_PROFILE_BYTES = 256 * 1024;
const readBody = (request: Request) => readJsonBody(request, MAX_PROFILE_BYTES);

/** The dependency is injected for tests against a real isolated database. */
export function createProfileHandlers(
  repository: ReturnType<typeof createProfileRepository>,
) {
  return {
    async GET(request: Request) {
      if (!isLocalRequest(request))
        return response(
          { error: "This profile is available only in the local workspace." },
          403,
        );
      try {
        return response({ profile: await repository.get() });
      } catch {
        return response(
          {
            error:
              "Could not load your saved profile. Check the database setup and try again.",
          },
          500,
        );
      }
    },
    async PUT(request: Request) {
      if (!isLocalRequest(request))
        return response(
          { error: "Profile changes must come from this local workspace." },
          403,
        );
      try {
        const parsed = profileSaveSchema.safeParse(await readBody(request));
        if (!parsed.success)
          return response(
            {
              error: "Please correct the highlighted fields.",
              fields: profileErrors(parsed.error.issues),
            },
            422,
          );
        return response({ profile: await repository.save(parsed.data) });
      } catch (error) {
        if (error instanceof RequestError)
          return response({ error: error.message }, error.status);
        if (error instanceof ProfileConflictError)
          return response({ error: error.message }, 409);
        return response(
          {
            error:
              "Could not save your profile. Your edits are still here; please try again.",
          },
          500,
        );
      }
    },
  };
}
