import { Resolver } from "node:dns/promises";
import { domainToASCII } from "node:url";

export type MxRecord = { exchange: string; priority: number };
export interface DnsClient {
  resolveMx(domain: string): Promise<MxRecord[]>;
  resolve4(domain: string): Promise<string[]>;
  resolve6(domain: string): Promise<string[]>;
}
export type DnsStatus =
  | "MX_PRESENT"
  | "IMPLICIT_MX"
  | "NULL_MX"
  | "NO_MAIL_ROUTE"
  | "DOMAIN_NOT_FOUND"
  | "INCONCLUSIVE";
export type DomainCheck = {
  domain: string;
  status: DnsStatus;
  records: MxRecord[];
  checkedAt: string;
  error: string | null;
  mailboxStatus: "NOT_CHECKED";
};

function errorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error
    ? String(error.code)
    : "UNKNOWN_DNS_ERROR";
}

/** DNS-only evidence. Never connects to an SMTP server and never verifies a mailbox. */
export function createDomainChecker(
  dns: DnsClient = new Resolver({ timeout: 3000, tries: 1 }),
) {
  const cache = new Map<string, Promise<DomainCheck>>();
  async function check(domain: string): Promise<DomainCheck> {
    const result: DomainCheck = {
      domain,
      status: "INCONCLUSIVE",
      records: [],
      checkedAt: new Date().toISOString(),
      error: null,
      mailboxStatus: "NOT_CHECKED",
    };
    try {
      const records = await dns.resolveMx(domain);
      const nullMx = records.filter(
        (record) => record.exchange === "." || record.exchange === "",
      );
      if (nullMx.length) {
        if (records.length === 1 && records[0].priority === 0)
          result.status = "NULL_MX";
        else result.error = "INVALID_MIXED_NULL_MX";
        return result;
      }
      result.records = records
        .filter((record) => record.exchange.trim())
        .sort(
          (a, b) =>
            a.priority - b.priority || a.exchange.localeCompare(b.exchange),
        );
      if (result.records.length) {
        result.status = "MX_PRESENT";
        return result;
      }
    } catch (error) {
      const code = errorCode(error);
      if (code === "ENOTFOUND") {
        result.status = "DOMAIN_NOT_FOUND";
        result.error = code;
        return result;
      }
      if (code !== "ENODATA") {
        result.error = code;
        return result;
      }
    }
    // RFC 5321: absence of MX does not rule out the implicit A/AAAA mail route.
    const addresses = await Promise.allSettled([
      dns.resolve4(domain),
      dns.resolve6(domain),
    ]);
    if (
      addresses.some(
        (entry) => entry.status === "fulfilled" && entry.value.length > 0,
      )
    )
      result.status = "IMPLICIT_MX";
    else if (
      addresses.some(
        (entry) =>
          entry.status === "rejected" &&
          !["ENODATA", "ENOTFOUND"].includes(errorCode(entry.reason)),
      )
    )
      result.error = "ADDRESS_LOOKUP_INCONCLUSIVE";
    else result.status = "NO_MAIL_ROUTE";
    return result;
  }
  return (input: string) => {
    const domain = domainToASCII(input.trim().replace(/\.$/, "")).toLowerCase();
    if (
      !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(
        domain,
      )
    )
      throw new Error("A valid public mail domain is required");
    let pending = cache.get(domain);
    if (!pending) {
      pending = check(domain);
      cache.set(domain, pending);
    }
    return pending;
  };
}
