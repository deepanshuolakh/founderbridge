import { isLocalRequest, privateJson } from "../http/local";
import { queryContacts, querySchema } from "./schema";
import { readContactLibrary } from "./store";
export function createContactsHandler(read = readContactLibrary) {
  return async (request: Request) => {
    if (!isLocalRequest(request))
      return privateJson(
        { error: "Contacts are available only in this local workspace." },
        403,
      );
    const params = new URL(request.url).searchParams;
    if ([...params.keys()].some((key) => params.getAll(key).length > 1))
      return privateJson({ error: "Use each filter once." }, 400);
    const query = querySchema.safeParse(Object.fromEntries(params));
    if (!query.success)
      return privateJson({ error: "Check the search and page filters." }, 400);
    try {
      return privateJson(queryContacts(await read(), query.data));
    } catch {
      return privateJson(
        {
          error:
            "Could not read the private contact library. Check the import file and try again.",
        },
        500,
      );
    }
  };
}
