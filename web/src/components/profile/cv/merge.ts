import { cvFactSchema, type CvFact } from "@/lib/cv/schema";
import { split, type Draft } from "../draft";

const same = (a: string, b: string) =>
  a.trim().normalize("NFKC").toLowerCase() ===
  b.trim().normalize("NFKC").toLowerCase();
export function selectedByDefault(fact: CvFact, draft: Draft) {
  if (
    typeof fact.value !== "string" ||
    fact.field === "skills" ||
    fact.field === "interests"
  )
    return true;
  const existing =
    draft[fact.field as "name" | "email" | "headline" | "location" | "bio"];
  return !existing.trim() || same(existing, fact.value);
}
export function mergeCvFacts(current: Draft, facts: CvFact[]) {
  const draft: Draft = {
    ...current,
    education: current.education.map((v) => ({ ...v })),
    experience: current.experience.map((v) => ({ ...v })),
    projects: current.projects.map((v) => ({ ...v })),
  };
  const errors: string[] = [],
    warnings: string[] = [];
  let changed = 0;
  for (const input of facts) {
    const parsed = cvFactSchema.safeParse(input);
    if (!parsed.success) {
      errors.push(
        `Check the selected ${input.field} suggestion: ${parsed.error.issues[0].message}.`,
      );
      continue;
    }
    const fact = parsed.data;
    if (typeof fact.value === "string") {
      if (fact.field === "skills" || fact.field === "interests") {
        const items = split(draft[fact.field]);
        if (items.some((v) => same(v, fact.value as string))) continue;
        if (items.length >= (fact.field === "skills" ? 30 : 20)) {
          errors.push(
            `Your ${fact.field} list is full. Deselect an import or remove an existing item first.`,
          );
          continue;
        }
        draft[fact.field] = [...items, fact.value].join(", ");
        changed++;
      } else {
        const field = fact.field as
          | "name"
          | "email"
          | "headline"
          | "location"
          | "bio";
        if (draft[field] !== fact.value) {
          draft[field] = fact.value;
          changed++;
        }
      }
      continue;
    }
    // Merge compatible records, fill only blanks, preserve existing work.
    const field = fact.field as "education" | "experience" | "projects";
    const rows = draft[field] as ({ _key: string } & Record<string, string>)[];
    const value = fact.value as Record<string, string>;
    const primary =
      field === "education"
        ? "institution"
        : field === "experience"
          ? "company"
          : "name";
    const secondary =
      field === "education"
        ? "degree"
        : field === "experience"
          ? "title"
          : null;
    const row = rows.find(
      (r) =>
        same(r[primary], value[primary]) &&
        (!secondary ||
          !r[secondary].trim() ||
          !value[secondary].trim() ||
          same(r[secondary], value[secondary])),
    );
    if (row) {
      let enriched = false;
      for (const [key, next] of Object.entries(value)) {
        if (!row[key]?.trim() && next.trim()) {
          row[key] = next;
          enriched = true;
        } else if (next.trim() && !same(row[key] ?? "", next))
          warnings.push(
            `Kept your existing ${field} ${key} for “${value[primary]}”. Edit it in the form if you want to replace it.`,
          );
      }
      if (enriched) changed++;
    } else if (rows.length >= 10)
      errors.push(
        `Your ${field} list already has 10 entries. Deselect an import or remove an existing entry first.`,
      );
    else {
      rows.push({ ...value, _key: crypto.randomUUID() });
      changed++;
    }
  }
  return {
    draft,
    changed,
    errors: [...new Set(errors)],
    warnings: [...new Set(warnings)],
  };
}
