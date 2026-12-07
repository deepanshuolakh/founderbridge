import type { RankedFounder } from "../matching/schema";
import type { UsedFact } from "./schema";
import { projectContribution, relevantSkills } from "./personalise";
import {
  defaultPlan,
  validatePlan,
  type DraftPlan,
  type DraftProfile,
} from "./plan";
export const GENERATOR_VERSION = "evidence-template-v2";

export function generateEvidenceDraft(
  profile: DraftProfile,
  match: RankedFounder,
  tone: "PROFESSIONAL" | "WARM",
  inputPlan: DraftPlan = defaultPlan(profile, match),
) {
  const plan = validatePlan(inputPlan, profile, match);
  const founder = match.founder;
  const introduction: UsedFact = {
    label: "Your introduction",
    text: `${profile.name} · ${profile.targetRole}`,
    origin: "PROFILE",
    sources: [],
  };
  const blocks: { text: string; fact: UsedFact }[] = [];
  for (const category of plan.reasonCategories) {
    const reason = match.reasons.find((item) => item.category === category)!;
    let text = "";
    switch (reason.category) {
      case "EDUCATION":
        text = `I noticed ${reason.catalogFact} in your background; ${reason.userFact} is part of mine as well.`;
        break;
      case "ORGANISATION":
        text = `I noticed your work with ${reason.catalogFact}; my experience also includes ${reason.userFact}.`;
        break;
      case "INTEREST":
        text = `Your interest in ${reason.catalogFact} caught my attention; I'm interested in ${reason.userFact} too.`;
        break;
      case "TOPIC":
        text = profile.skills.includes(reason.userFact)
          ? `My skills include ${reason.userFact}; your company's work in ${reason.catalogFact} caught my attention.`
          : `I'm interested in ${reason.userFact}, which connects with your company's work in ${reason.catalogFact}.`;
        break;
      case "SECTOR":
        text = `I'm interested in ${reason.userFact} and would like to learn more about ${founder.company.name}'s work in this area.`;
        break;
      case "CITY":
        text = `Your company's published location in ${founder.company.location} aligns with my preference for ${reason.userFact}.`;
        break;
    }
    blocks.push({
      text,
      fact: {
        label: reason.title,
        text: reason.explanation,
        origin: reason.group,
        sources: reason.evidence,
      },
    });
  }
  if (plan.includeSkills) {
    const alreadyUsed = new Set(
      match.reasons
        .filter(
          (reason) =>
            plan.reasonCategories.includes(reason.category) &&
            reason.category === "TOPIC",
        )
        .map((reason) => reason.userFact),
    );
    const skills = relevantSkills(profile.skills, match)
      .filter((skill) => !alreadyUsed.has(skill))
      .slice(0, 3);
    if (skills.length)
      blocks.push({
        text: `My skills include ${skills.join(", ")}.`,
        fact: {
          label: "Your skills",
          text: skills.join(", "),
          origin: "PROFILE",
          sources: [],
        },
      });
  }
  if (plan.projectIndex >= 0) {
    const project = profile.projects[plan.projectIndex];
    const contribution = projectContribution(project.description);
    blocks.push({
      text: `One project I can share is ${project.name}.${contribution ? ` ${contribution}${/[.!?…]$/.test(contribution) ? "" : "."}` : ""}`,
      fact: {
        label: "Your project",
        text: contribution ? `${project.name}: ${contribution}` : project.name,
        origin: "PROFILE",
        sources: [],
      },
    });
  }
  const intro =
    plan.opening === "CURIOUS"
      ? `My name is ${profile.name}. I'm exploring ${profile.targetRole} opportunities and would like to learn more about ${founder.company.name}.`
      : `I'm ${profile.name}, and I'd like to explore ${profile.targetRole} opportunities at ${founder.company.name}.`;
  const close =
    plan.closing === "CONTRIBUTION"
      ? "Would you be open to discussing where my background could contribute to your work?"
      : "Would you be open to a short conversation about your work and where I might contribute?";
  const ending = `${tone === "WARM" ? "Thanks" : "Best regards"},\n${profile.name}`;
  const render = () =>
    [
      `Hi ${founder.name},`,
      intro,
      ...blocks.map((block) => block.text),
      close,
      ending,
    ].join("\n\n");
  // Remove whole optional blocks rather than truncating a factual sentence.
  while (render().split(/\s+/).length > 220 && blocks.length > 1) blocks.pop();
  const roleSubject = `Introduction: ${profile.targetRole}`;
  const companySubject = `A quick introduction — ${founder.company.name}`;
  return {
    subject:
      plan.subject === "ROLE" && roleSubject.length <= 200
        ? roleSubject
        : companySubject.length <= 200
          ? companySubject
          : "A quick introduction",
    body: render(),
    usedFacts: [introduction, ...blocks.map((block) => block.fact)],
  };
}
