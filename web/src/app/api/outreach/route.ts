import { connection } from "next/server";
import { db } from "@/lib/db";
import { createOutreachRepository } from "@/lib/outreach/repository";
import { createOutreachHandlers } from "@/lib/outreach/http";
const handlers = createOutreachHandlers(createOutreachRepository(db));
export async function GET(request: Request) {
  await connection();
  return handlers.list(request);
}
