import { createCvImportHandler } from "@/lib/cv/http";

const handler = createCvImportHandler();
export async function POST(request: Request) {
  return handler(request);
}
