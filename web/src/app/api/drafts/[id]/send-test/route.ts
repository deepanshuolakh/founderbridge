import { db } from "@/lib/db";
import { createOutreachRepository } from "@/lib/outreach/repository";
import { createOutreachHandlers } from "@/lib/outreach/http";
const handlers = createOutreachHandlers(createOutreachRepository(db));
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handlers.send(request, (await context.params).id);
}
