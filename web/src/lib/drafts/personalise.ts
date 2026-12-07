import type { ProfileData } from "../profile/schema";
import type { RankedFounder } from "../matching/schema";
import { normalise } from "../matching/normalise";

const common = new Set(
  "the and with for from this that their your our are was were has have build built using use users work company platform tools into through about basic familiarity".split(
    " ",
  ),
);
const terms = (text: string) =>
  new Set(
    normalise(text)
      .split(" ")
      .filter(
        (word) =>
          !common.has(word) &&
          (word.length > 2 ||
            ["ai", "ml", "go", "c#", "ui", "ux"].includes(word)),
      ),
  );
function companyTerms(match: RankedFounder) {
  return terms(
    [...match.founder.company.topics, match.founder.company.summary].join(" "),
  );
}
export function relevantSkills(skills: string[], match: RankedFounder) {
  const target = companyTerms(match);
  return skills
    .map((value, index) => ({
      value,
      index,
      score: [...terms(value)].filter((term) => target.has(term)).length,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((item) => item.value);
}
export function relevantProjectIndex(
  projects: ProfileData["projects"],
  match: RankedFounder,
) {
  if (!projects.length) return -1;
  const target = companyTerms(match);
  return projects
    .slice(0, 10)
    .map((project, index) => ({
      index,
      score:
        [...terms(project.name)].filter((term) => target.has(term)).length * 3 +
        [...terms(project.description)].filter((term) => target.has(term))
          .length,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)[0].index;
}
/** Include a complete user-written sentence/line, never a cut-off achievement. */
export function projectContribution(description: string) {
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  for (const line of description.split(/\r?\n/)) {
    const clean = line.trim().replace(/^[•●▪◦‣]\s*/, "");
    for (const sentence of segmenter.segment(clean)) {
      const excerpt = sentence.segment.trim();
      if (excerpt && excerpt.length <= 300 && excerpt.split(/\s+/).length <= 40)
        return excerpt;
    }
  }
  return "";
}
