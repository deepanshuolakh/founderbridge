import { createHash } from "node:crypto";

export function companyDomain(website: string) {
  return new URL(website).hostname
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/\.$/, "");
}

export function fingerprint(value: unknown): string {
  function canonical(input: unknown): unknown {
    if (input instanceof Date) return input.toISOString();
    if (Array.isArray(input)) return input.map(canonical);
    if (input && typeof input === "object") {
      return Object.fromEntries(
        Object.entries(input)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, item]) => [key, canonical(item)]),
      );
    }
    return input;
  }
  return createHash("sha256")
    .update(JSON.stringify(canonical(value)))
    .digest("hex");
}

export function founderFactId(founderId: string, kind: string, value: string) {
  return `${founderId}-${fingerprint([kind, value.trim().toLowerCase()]).slice(0, 20)}`;
}
