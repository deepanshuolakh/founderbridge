import { connection } from "next/server";
import { db } from "@/lib/db";
import { createWorkspaceRepository } from "@/lib/workspace/repository";
import { createWorkspaceHandler } from "@/lib/workspace/http";
const handler = createWorkspaceHandler(createWorkspaceRepository(db));
export async function GET(request: Request) {
  await connection();
  return handler(request);
}
