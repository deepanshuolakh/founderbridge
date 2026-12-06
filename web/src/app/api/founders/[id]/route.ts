import { connection } from "next/server";
import { db } from "@/lib/db";
import { createMatchingHandlers } from "@/lib/matching/http";
import { createMatchingRepository } from "@/lib/matching/repository";
const handlers = createMatchingHandlers(createMatchingRepository(db));
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();
  return handlers.detail(request, (await params).id);
}
