import { cvFactSchema, type CvFact } from "@/lib/cv/schema";
import { split, type Draft } from "../draft";
import { institutionKey } from "@/lib/matching/normalise";

const same = (a: string, b: string) =>
  a.trim().normalize("NFKC").toLowerCase() ===
  b.trim().normalize("NFKC").toLowerCase();
const skillKey = (value: string) => {
  const key = value
    .replace(/\s*\(basic familiarity\)\s*$|\*\s*$/i, "")
    .trim()
    .normalize("NFKC")
    .toLowerCase();
  // Explicit library aliases only; keep unrelated technologies distinct.
  return key === "sk-learn" || key === "sklearn" ? "scikit-learn" : key;
};
const degreeKey = (value: string) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\(\s*hons?\.?\s*\)/g, "")
    .replace(/[.\s]+/g, "");
export function selectedByDefault(fact: CvFact, draft: Draft) {
  if (fact.field === "skills") {
    const existing = split(draft.skills).find(
      (value) => skillKey(value) === skillKey(fact.value),
    );
    return !existing || same(existing, fact.value);
  }
  if (typeof fact.value !== "string" || fact.field === "interests") return true;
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
        const replacement =
          fact.field === "skills"
            ? items.findIndex(
                (value) => skillKey(value) === skillKey(fact.value as string),
              )
            : -1;
        if (replacement >= 0) {
          items[replacement] = fact.value;
          draft[fact.field] = items.join(", ");
          changed++;
          continue;
        }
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
          "name" | "email" | "headline" | "location" | "bio";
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
        (field === "education"
          ? institutionKey(r[primary]) === institutionKey(value[primary])
          : same(r[primary], value[primary])) &&
        (!secondary ||
          !r[secondary].trim() ||
          !value[secondary].trim() ||
          (field === "education"
            ? degreeKey(r[secondary]) === degreeKey(value[secondary])
            : same(r[secondary], value[secondary]))),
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

/** Preserve current details and leave overflow unchecked, rather than blocking
 * every useful suggestion because a pre-existing collection is nearly full. */
export function defaultCvSelection(draft: Draft, facts: CvFact[]) {
  const selected: CvFact[] = [];
  for (const fact of facts) {
    if (
      selectedByDefault(fact, draft) &&
      !mergeCvFacts(draft, [...selected, fact]).errors.length
    )
      selected.push(fact);
  }
  return new Set(selected.map((fact) => fact.id));
}
