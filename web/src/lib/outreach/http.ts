import { z } from "zod";
import { isLocalRequest, privateJson } from "../http/local";
import { readJsonBody, JsonRequestError } from "../http/json";
import { draftIdSchema } from "../drafts/schema";
import { MailSetupError } from "./config";
import { OutreachError, type createOutreachRepository } from "./repository";
import { outreachQuerySchema } from "./schema";

export function createOutreachHandlers(
  repository: ReturnType<typeof createOutreachRepository>,
) {
  const forbidden = () =>
    privateJson(
      {
        error:
          "Test sending and tracking are available only in this local workspace.",
      },
      403,
    );
  function failure(error: unknown) {
    if (error instanceof OutreachError || error instanceof JsonRequestError)
      return privateJson({ error: error.message }, error.status);
    if (error instanceof MailSetupError)
      return privateJson({ error: error.message }, 503);
    if (error instanceof z.ZodError)
      return privateJson(
        {
          error:
            "Review the saved draft, test inbox and required fields before continuing.",
        },
        422,
      );
    return privateJson(
      {
        error:
          "The result could not be confirmed. Check the tracker and your inbox before trying again; the test may already have been sent.",
      },
      500,
    );
  }
  return {
    async list(request: Request) {
      if (!isLocalRequest(request)) return forbidden();
      const params = new URL(request.url).searchParams;
      if (
        [...new Set(params.keys())].some((key) => params.getAll(key).length > 1)
      )
        return privateJson({ error: "Use each filter once." }, 400);
      const input = outreachQuerySchema.safeParse(Object.fromEntries(params));
      if (!input.success)
        return privateJson(
          { error: "Check the tracker filters and page number." },
          400,
        );
      try {
        return privateJson(await repository.list(input.data));
      } catch (e) {
        return failure(e);
      }
    },
    async send(request: Request, id: unknown) {
      if (!isLocalRequest(request)) return forbidden();
      const parsed = draftIdSchema.safeParse(id);
      if (!parsed.success)
        return privateJson({ error: "Draft not found." }, 404);
      try {
        return privateJson({
          attempt: await repository.send(
            parsed.data,
            await readJsonBody(request, 16 * 1024),
          ),
        });
      } catch (e) {
        return failure(e);
      }
    },
    async get(request: Request, id: unknown) {
      if (!isLocalRequest(request)) return forbidden();
      const parsed = z.uuid().safeParse(id);
      if (!parsed.success)
        return privateJson({ error: "Test record not found." }, 404);
      try {
        const attempt = await repository.get(parsed.data);
        return attempt
          ? privateJson({ attempt })
          : privateJson({ error: "Test record not found." }, 404);
      } catch (e) {
        return failure(e);
      }
    },
    async update(request: Request, id: unknown) {
      if (!isLocalRequest(request)) return forbidden();
      const parsed = z.uuid().safeParse(id);
      if (!parsed.success)
        return privateJson({ error: "Test record not found." }, 404);
      try {
        return privateJson({
          attempt: await repository.update(
            parsed.data,
            await readJsonBody(request, 16 * 1024),
          ),
        });
      } catch (e) {
        return failure(e);
      }
    },
  };
}
