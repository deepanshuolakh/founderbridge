import { isLocalRequest, privateJson } from "../http/local";
import type { createWorkspaceRepository } from "./repository";
export function createWorkspaceHandler(
  repository: ReturnType<typeof createWorkspaceRepository>,
) {
  return async (request: Request) => {
    if (!isLocalRequest(request))
      return privateJson(
        { error: "This workspace is available only on this computer." },
        403,
      );
    try {
      return privateJson(await repository.get());
    } catch {
      return privateJson(
        {
          error:
            "Could not load your workspace. Your saved data has not been changed.",
        },
        500,
      );
    }
  };
}
