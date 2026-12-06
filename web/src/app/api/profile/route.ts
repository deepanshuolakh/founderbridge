import { connection } from "next/server";
import { db } from "@/lib/db";
import { createProfileRepository } from "@/lib/profile/repository";
import { createProfileHandlers } from "@/lib/profile/http";

const handlers = createProfileHandlers(createProfileRepository(db));
export async function GET(request: Request) {
  await connection();
  return handlers.GET(request);
}
export async function PUT(request: Request) {
  return handlers.PUT(request);
}
