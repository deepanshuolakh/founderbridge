import { modelTaskErrorResponse } from "../ai/runtime";
import { isLocalRequest, privateJson } from "../http/local";
import { CvImportError } from "./error";
import { MAX_CV_REQUEST_BYTES } from "./limits";
import { extractCv } from "./model";
import { parseCv, safeFileName, validateCvFile } from "./parse";
import { cvResultSchema } from "./schema";

async function readUpload(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(type))
    throw new CvImportError("Upload a PDF or DOCX using the CV picker.", 415);
  const declared = request.headers.get("content-length");
  if (
    declared &&
    (!/^\d+$/.test(declared) || Number(declared) > MAX_CV_REQUEST_BYTES)
  )
    throw new CvImportError("Choose a CV no larger than 5 MB.", 413);
  if (!request.body) throw new CvImportError("Choose a CV to upload.", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      if (request.signal.aborted)
        throw new CvImportError("CV import was cancelled.", 408);
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_CV_REQUEST_BYTES) {
        await reader.cancel();
        throw new CvImportError("Choose a CV no larger than 5 MB.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    data.set(chunk, offset);
    offset += chunk.length;
  }
  let form: FormData;
  try {
    form = await new Response(data, {
      headers: { "Content-Type": type },
    }).formData();
  } catch {
    throw new CvImportError(
      "The upload was incomplete. Please select your CV again.",
      400,
    );
  }
  const entries = [...form.entries()];
  if (
    entries.length !== 1 ||
    entries[0][0] !== "cv" ||
    !(entries[0][1] instanceof File)
  )
    throw new CvImportError("Upload exactly one CV file.", 400);
  return entries[0][1];
}
export function createCvImportHandler(
  deps = { parse: parseCv, extract: extractCv },
) {
  let busy = false;
  return async (request: Request) => {
    if (!isLocalRequest(request))
      return privateJson(
        { error: "CV import is available only in this local workspace." },
        403,
      );
    if (busy)
      return privateJson(
        {
          error:
            "A CV is already being processed. Wait for it to finish, then try again.",
        },
        429,
      );
    busy = true;
    try {
      const file = await readUpload(request);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const format = validateCvFile(file.name, file.type, bytes);
      const document = await deps.parse(bytes, format, request.signal);
      const result = await deps.extract(document, request.signal);
      return privateJson({
        result: cvResultSchema.parse({
          fileName: safeFileName(file.name),
          document,
          ...result,
          warnings: [...document.warnings, ...result.warnings],
          version: "cv-evidence-v1",
        }),
      });
    } catch (error) {
      const modelFailure = modelTaskErrorResponse(error);
      if (modelFailure) return modelFailure;
      return error instanceof CvImportError
        ? privateJson({ error: error.message }, error.status)
        : privateJson(
            {
              error:
                "CV import failed. Your background has not changed. Please try again.",
            },
            500,
          );
    } finally {
      busy = false;
    }
  };
}
