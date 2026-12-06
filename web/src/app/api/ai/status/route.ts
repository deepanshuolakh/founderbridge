import { connection } from "next/server";
import { isLocalRequest, privateJson } from "@/lib/http/local";
import { modelStatus } from "@/lib/drafts/ollama";
export async function GET(request: Request) {
  await connection();
  return isLocalRequest(request)
    ? privateJson(await modelStatus())
    : privateJson({ error: "Local workspace only." }, 403);
}
