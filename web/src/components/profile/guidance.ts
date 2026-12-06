import { split, type Draft } from "./draft";

export function profileGuidance(draft: Draft) {
  const tips: { target: string; text: string }[] = [];
  if (draft.name.trim().length < 2)
    tips.push({
      target: "name",
      text: "Add your name so introductions can sound like you.",
    });
  if (!split(draft.skills).length)
    tips.push({
      target: "skills",
      text: "Add specific skills you can demonstrate through your work.",
    });
  if (draft.targetRole.trim().length < 2)
    tips.push({
      target: "targetRole",
      text: "Tell us the role you want so recommendations have direction.",
    });
  draft.projects.forEach((project, index) => {
    if (!URL.canParse(project.url)) return;
    const host = new URL(project.url).hostname.replace(/\.$/, "");
    if (
      ["example.com", "example.org", "example.net"].some(
        (domain) => host === domain || host.endsWith(`.${domain}`),
      )
    )
      tips.push({
        target: `projects.${index}.url`,
        text: `Project ${index + 1} uses an example-domain link. Replace it with your real project URL or leave it blank.`,
      });
  });
  if (!draft.education.some((item) => item.institution.trim()))
    tips.push({
      target: "education",
      text: "Optional: add your institution to support shared-education connections.",
    });
  if (
    !draft.experience.some((item) => item.company.trim()) &&
    !draft.projects.some((item) => item.name.trim() && item.description.trim())
  )
    tips.push({
      target: "projects",
      text: "Optional: describe a project and your contribution to give future emails concrete context.",
    });
  if (!split(draft.interests).length && !draft.preferredSectors.length)
    tips.push({
      target: "interests",
      text: "Optional: add interests or sectors to explain what draws you to a company.",
    });
  return tips.slice(0, 3);
}
export function profileFieldLabel(path: string) {
  const labels: Record<string, string> = {
    name: "Full name",
    email: "Your email",
    headline: "Short headline",
    location: "Current city",
    bio: "Your introduction",
    targetRole: "Desired role",
    skills: "Skills",
    interests: "Interests",
    preferredLocations: "Preferred cities",
    preferredSectors: "Preferred sectors",
    workMode: "Work preference",
    education: "Education",
    experience: "Experience",
    projects: "Projects",
    institution: "Institution",
    degree: "Degree",
    fieldOfStudy: "Field of study",
    company: "Company",
    title: "Role",
    description: "Description",
    url: "Project link",
  };
  const [section, index, field] = path.split(".");
  if (index !== undefined && /^\d+$/.test(index))
    return `${labels[section] ?? section} ${Number(index) + 1}${field ? `: ${field === "name" ? "Project name" : (labels[field] ?? field)}` : ""}`;
  return labels[section] ?? "Profile";
}
