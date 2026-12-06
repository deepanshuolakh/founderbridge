import { isLocalRequest, privateJson } from "../http/local";
import { founderIdSchema, matchQuerySchema } from "./schema";
import type { createMatchingRepository } from "./repository";

export function createMatchingHandlers(
  repository: ReturnType<typeof createMatchingRepository>,
) {
  return {
    async list(request: Request) {
      if (!isLocalRequest(request))
        return privateJson(
          { error: "Matches are available only in this local workspace." },
          403,
        );
      const search = new URL(request.url).searchParams;
      if (
        [...new Set(search.keys())].some((key) => search.getAll(key).length > 1)
      )
        return privateJson({ error: "Use each filter once." }, 400);
      const parsed = matchQuerySchema.safeParse(Object.fromEntries(search));
      if (!parsed.success)
        return privateJson(
          { error: "Check the search filters and page number." },
          400,
        );
      try {
        return privateJson(await repository.list(parsed.data));
      } catch {
        return privateJson(
          {
            error:
              "Could not load founder matches. Check the database setup and try again.",
          },
          500,
        );
      }
    },
    async detail(request: Request, id: unknown) {
      if (!isLocalRequest(request))
        return privateJson(
          {
            error:
              "Founder profiles are available only in this local workspace.",
          },
          403,
        );
      const parsed = founderIdSchema.safeParse(id);
      if (!parsed.success)
        return privateJson({ error: "Founder not found." }, 404);
      try {
        const detail = await repository.detail(parsed.data);
        return detail
          ? privateJson(detail)
          : privateJson(
              {
                error:
                  "Founder unavailable. This record may need a new source review.",
              },
              404,
            );
      } catch {
        return privateJson(
          { error: "Could not load this founder. Please try again." },
          500,
        );
      }
    },
  };
}
