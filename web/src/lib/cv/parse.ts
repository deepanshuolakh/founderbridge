import { Worker } from "node:worker_threads";
import { resolve } from "node:path";
import { CvImportError } from "./error";
import {
  CV_PARSE_TIMEOUT_MS,
  MAX_CV_BLOCKS,
  MAX_CV_BYTES,
  MAX_CV_PAGES,
  MAX_CV_TEXT,
} from "./limits";
import { parsedCvSchema } from "./schema";

export function validateCvFile(name: string, type: string, bytes: Uint8Array) {
  if (!bytes.length) throw new CvImportError("The selected file is empty.");
  if (bytes.length > MAX_CV_BYTES)
    throw new CvImportError("Choose a CV no larger than 5 MB.", 413);
  const extension = name.split(".").pop()?.toLowerCase();
  const pdf =
    extension === "pdf" &&
    new TextDecoder().decode(bytes.subarray(0, 5)) === "%PDF-";
  const docx =
    extension === "docx" &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 3 &&
    bytes[3] === 4;
  const allowed =
    extension === "pdf"
      ? ["application/pdf"]
      : [
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ];
  if (
    (!pdf && !docx) ||
    (type && type !== "application/octet-stream" && !allowed.includes(type))
  )
    throw new CvImportError(
      "Upload a PDF or DOCX CV with a matching file type. Other formats are not supported.",
      415,
    );
  return pdf ? ("PDF" as const) : ("DOCX" as const);
}
export function safeFileName(name: string) {
  return (
    name
      .split(/[\\/]/)
      .pop()!
      .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "")
      .slice(0, 150) || "CV"
  );
}
export async function parseCv(
  bytes: Uint8Array,
  format: "PDF" | "DOCX",
  signal?: AbortSignal,
  timeoutMs = CV_PARSE_TIMEOUT_MS,
) {
  if (signal?.aborted) throw new CvImportError("CV import was cancelled.", 408);
  return new Promise<ReturnType<typeof parsedCvSchema.parse>>(
    (resolveResult, reject) => {
      const worker = new Worker(
        resolve(process.cwd(), "src/lib/cv/parse-worker.mjs"),
        {
          execArgv: [],
          workerData: {
            bytes,
            format,
            limits: {
              text: MAX_CV_TEXT,
              pages: MAX_CV_PAGES,
              blocks: MAX_CV_BLOCKS,
            },
          },
          resourceLimits: { maxOldGenerationSizeMb: 192, stackSizeMb: 4 },
        },
      );
      let settled = false;
      const finish = (error?: CvImportError, result?: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        signal?.removeEventListener("abort", aborted);
        void worker.terminate();
        if (error) reject(error);
        else {
          const parsed = parsedCvSchema.safeParse(result);
          if (
            !parsed.success ||
            (parsed.success &&
              parsed.data.blocks.reduce((n, b) => n + b.text.length, 0) >
                MAX_CV_TEXT)
          )
            reject(
              new CvImportError(
                "Could not read the CV within the document limits. Export a simpler PDF or DOCX.",
              ),
            );
          else resolveResult(parsed.data);
        }
      };
      const aborted = () =>
        finish(new CvImportError("CV import was cancelled.", 408));
      const timer = setTimeout(
        () =>
          finish(
            new CvImportError(
              "Reading this CV took too long. Export a simpler PDF or DOCX.",
              408,
            ),
          ),
        Math.min(timeoutMs, CV_PARSE_TIMEOUT_MS),
      );
      signal?.addEventListener("abort", aborted, { once: true });
      worker.once("message", (message) =>
        finish(
          message.error ? new CvImportError(message.error) : undefined,
          message.result,
        ),
      );
      worker.once("error", () =>
        finish(
          new CvImportError(
            "Could not read this CV within the safe document limits. Export a simpler PDF or DOCX.",
          ),
        ),
      );
      worker.once("exit", () => {
        if (!settled)
          finish(
            new CvImportError(
              "The CV reader stopped. Please try an unlocked PDF or DOCX.",
            ),
          );
      });
    },
  );
}
