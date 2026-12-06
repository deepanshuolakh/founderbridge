export class JsonRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export async function readJsonBody(request: Request, maxBytes: number) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new JsonRequestError("Send the request as JSON.", 415);
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes)
    throw new JsonRequestError("Request data is too large.", 413);
  if (!request.body)
    throw new JsonRequestError("Request data is missing.", 400);
  const reader = request.body.getReader(),
    decoder = new TextDecoder();
  let size = 0,
    text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new JsonRequestError("Request data is too large.", 413);
      }
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new JsonRequestError("Request data is not valid JSON.", 400);
  }
}
