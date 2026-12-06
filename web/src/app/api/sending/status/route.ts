import { connection } from "next/server";
import { sendingStatus } from "@/lib/outreach/config";
import { isLocalRequest, privateJson } from "@/lib/http/local";
export async function GET(request: Request) {
  await connection();
  return isLocalRequest(request)
    ? privateJson(sendingStatus())
    : privateJson({ error: "Local workspace only." }, 403);
}
