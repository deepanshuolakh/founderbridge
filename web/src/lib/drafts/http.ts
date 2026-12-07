import { modelTaskErrorResponse } from "../ai/runtime";
import { isLocalRequest, privateJson } from "../http/local";
import { JsonRequestError, readJsonBody } from "../http/json";
import { DraftError, type createDraftRepository } from "./repository";
import { ModelUnavailableError } from "./ollama";
import {
  draftIdSchema,
  draftQuerySchema,
  editDraftSchema,
  generateDraftSchema,
} from "./schema";
import { z } from "zod";
export function createDraftHandlers(
  repository: ReturnType<typeof createDraftRepository>,
) {
  const forbidden = () =>
    privateJson(
      { error: "Drafts are available only in this local workspace." },
      403,
    );
  function failure(error: unknown) {
    const modelFailure = modelTaskErrorResponse(error);
    if (modelFailure) return modelFailure;
    if (error instanceof DraftError || error instanceof JsonRequestError)
      return privateJson({ error: error.message }, error.status);
    if (error instanceof ModelUnavailableError)
      return privateJson({ error: error.message }, 503);
    if (error instanceof z.ZodError)
      return privateJson(
        {
          error: "Check the draft fields and try again.",
          fields: Object.fromEntries(
            error.issues.map((issue) => [issue.path.join("."), issue.message]),
          ),
        },
        422,
      );
    return privateJson(
      {
        error:
          "Could not save or load this draft. Your current edits are still here; please try again.",
      },
      500,
    );
  }
  return {
    async GET(request: Request) {
      if (!isLocalRequest(request)) return forbidden();
      const params = new URL(request.url).searchParams;
      if (
        [...new Set(params.keys())].some((key) => params.getAll(key).length > 1)
      )
        return privateJson({ error: "Use each filter once." }, 400);
      const query = draftQuerySchema.safeParse(Object.fromEntries(params));
      if (!query.success)
        return privateJson(
          { error: "Check the draft filters and page number." },
          400,
        );
      try {
        return privateJson(await repository.list(query.data));
      } catch (error) {
        return failure(error);
      }
    },
    async POST(request: Request) {
      if (!isLocalRequest(request)) return forbidden();
      try {
        const input = generateDraftSchema.parse(
          await readJsonBody(request, 32 * 1024),
        );
        return privateJson({
          draft: await repository.generate(input, request.signal),
        });
      } catch (error) {
        return failure(error);
      }
    },
    async detail(request: Request, id: unknown) {
      if (!isLocalRequest(request)) return forbidden();
      const parsed = draftIdSchema.safeParse(id);
      if (!parsed.success)
        return privateJson({ error: "Draft not found." }, 404);
      try {
        const draft = await repository.get(parsed.data);
        return draft
          ? privateJson({ draft })
          : privateJson({ error: "Draft not found." }, 404);
      } catch (error) {
        return failure(error);
      }
    },
    async PUT(request: Request, id: unknown) {
      if (!isLocalRequest(request)) return forbidden();
      const parsed = draftIdSchema.safeParse(id);
      if (!parsed.success)
        return privateJson({ error: "Draft not found." }, 404);
      try {
        const input = editDraftSchema.parse(
          await readJsonBody(request, 32 * 1024),
        );
        return privateJson({
          draft: await repository.save(parsed.data, input),
        });
      } catch (error) {
        return failure(error);
      }
    },
  };
}
