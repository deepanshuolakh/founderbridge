import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createDatabaseClient } from "../src/lib/db/client";
import { appRoot } from "../src/lib/db/config";
import { createDomainChecker } from "../src/lib/email/domain-check";

const client = createDatabaseClient();
const check = createDomainChecker();
const started = Date.now();
try {
  const candidates = await client.emailCandidate.findMany({
    orderBy: { id: "asc" },
  });
  if (!candidates.length)
    throw new Error("No candidates found. Run npm run email:import first.");
  const results = [];
  // Sequential requests with per-domain caching keep this small research check modest.
  for (const candidate of candidates) {
    const result = await check(candidate.domain);
    const saved = await client.emailCandidate.updateMany({
      where: {
        id: candidate.id,
        address: candidate.address,
        domain: candidate.domain,
      },
      data: {
        mxStatus: result.status,
        mxRecords: result.records,
        dnsCheckedAt: new Date(result.checkedAt),
        dnsError: result.error,
      },
    });
    results.push({
      address: candidate.address,
      kind: candidate.contactKind,
      attribution: candidate.attributionStatus,
      sourceUrl: candidate.sourceUrl,
      ...result,
      saved: saved.count === 1,
    });
  }
  const report = {
    performedAt: new Date().toISOString(),
    elapsedMs: Date.now() - started,
    uniqueDomains: new Set(results.map((item) => item.domain)).size,
    method:
      "DNS only; no SMTP connections or messages; mailbox existence and catch-all behaviour remain unknown.",
    results,
  };
  const folder = resolve(appRoot, "data/research");
  await mkdir(folder, { recursive: true });
  await writeFile(
    resolve(folder, "email-domain-checks.json"),
    JSON.stringify(report, null, 2) + "\n",
  );
  console.table(
    results.map((item) => ({
      address: item.address,
      kind: item.kind,
      attribution: item.attribution,
      domainStatus: item.status,
      error: item.error,
      mailbox: item.mailboxStatus,
    })),
  );
  console.log(
    `Saved data/research/email-domain-checks.json. Checked ${report.uniqueDomains} unique domains in ${report.elapsedMs}ms. No mailbox was marked verified.`,
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
