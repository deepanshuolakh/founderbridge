import { connection } from "next/server";
import { db } from "@/lib/db";
import { createOutreachRepository } from "@/lib/outreach/repository";
import { createOutreachHandlers } from "@/lib/outreach/http";
const handlers = createOutreachHandlers(createOutreachRepository(db));
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  await connection();
  return handlers.get(request, (await context.params).id);
}
export async function PUT(request: Request, context: Context) {
  return handlers.update(request, (await context.params).id);
}
