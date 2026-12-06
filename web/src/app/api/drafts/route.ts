import { connection } from "next/server";
import { db } from "@/lib/db";
import { createDraftHandlers } from "@/lib/drafts/http";
import { createDraftRepository } from "@/lib/drafts/repository";
const handlers = createDraftHandlers(createDraftRepository(db));
export async function GET(request: Request) {
  await connection();
  return handlers.GET(request);
}
export async function POST(request: Request) {
  return handlers.POST(request);
}
