/** Ignore presentation-only list markers, retaining meaningful punctuation. */
export const normalizedEvidence = (value: string) =>
  value
    .normalize("NFKC")
    .replace(/(^|\n)[\t ]*[•●▪◦‣][\t ]*/g, "$1")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Preserve an explicit footnote's meaning, including when AI drops the star. */
export function qualifyCvSkill(value: string, quote: string, source: string) {
  const base = value.replace(/\*\s*$/, "").trim();
  const escaped = base
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  const marker = new RegExp(
    `(?:^|[^\\p{L}\\p{N}_+#])${escaped}\\*(?=$|[^\\p{L}\\p{N}_+#])`,
    "iu",
  );
  if (!marker.test(quote)) return { value };
  // Restrict the explicit definition to the same nearby source section. A star
  // for a laboratory course or another footnote must never become proficiency.
  const footnote =
    /\(?\s*\*\s*(?:denotes|indicates|means)\s+basic\s+(?:familiarity|knowledge)\s*\)?/i;
  const definition = source.match(footnote);
  const sourceMarker = source.match(marker);
  if (
    !definition ||
    !sourceMarker ||
    Math.abs(definition.index! - sourceMarker.index!) > 2000
  )
    return { value: `${base}*` };
  return { value: `${base} (basic familiarity)`, note: definition[0].trim() };
}
