import { connection } from "next/server";
import { db } from "@/lib/db";
import { createDraftHandlers } from "@/lib/drafts/http";
import { createDraftRepository } from "@/lib/drafts/repository";
const handlers = createDraftHandlers(createDraftRepository(db));
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  await connection();
  return handlers.detail(request, (await params).id);
}
export async function PUT(request: Request, { params }: Context) {
  return handlers.PUT(request, (await params).id);
}
