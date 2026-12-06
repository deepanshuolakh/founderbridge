import "dotenv/config";
import { createDatabaseClient } from "../src/lib/db/client";
const client = createDatabaseClient();
try {
  const candidates = await client.emailCandidate.findMany({
    orderBy: { id: "asc" },
  });
  console.table(
    candidates.map((item) => ({
      address: item.address,
      kind: item.contactKind,
      attribution: item.attributionStatus,
      domainCheck: item.mxStatus,
      mailbox: item.mailboxStatus,
      purpose: item.purpose,
    })),
  );
  console.log(
    "Shared/support addresses are not individual founder contacts. NAME_MATCH attribution is unconfirmed. MX_PRESENT never means a verified mailbox.",
  );
} finally {
  await client.$disconnect();
}
