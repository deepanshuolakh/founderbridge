import type { ProfileData } from "@/lib/profile/schema";

type Row<T> = T & { _key: string };
export type Draft = Omit<
  ProfileData,
  | "skills"
  | "interests"
  | "preferredLocations"
  | "education"
  | "experience"
  | "projects"
> & {
  skills: string;
  interests: string;
  preferredLocations: string;
  education: Row<ProfileData["education"][number]>[];
  experience: Row<ProfileData["experience"][number]>[];
  projects: Row<ProfileData["projects"][number]>[];
};
export const empty: Draft = {
  name: "",
  email: "",
  headline: "",
  location: "",
  bio: "",
  targetRole: "",
  workMode: "ANY",
  skills: "",
  interests: "",
  preferredSectors: [],
  preferredLocations: "",
  education: [],
  experience: [],
  projects: [],
};
export const split = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
export function toDraft(data: ProfileData): Draft {
  const keyRows = <T>(rows: T[]) =>
    rows.map((row) => ({ ...row, _key: crypto.randomUUID() }));
  return {
    ...data,
    skills: data.skills.join(", "),
    interests: data.interests.join(", "),
    preferredLocations: data.preferredLocations.join(", "),
    education: keyRows(data.education),
    experience: keyRows(data.experience),
    projects: keyRows(data.projects),
  };
}
export function payload(draft: Draft) {
  const stripKeys = <T extends { _key: string }>(rows: T[]) =>
    rows.map((row) => {
      const result = { ...row };
      delete (result as Partial<T>)._key;
      return result;
    });
  return {
    ...draft,
    skills: split(draft.skills),
    interests: split(draft.interests),
    preferredLocations: split(draft.preferredLocations),
    education: stripKeys(draft.education),
    experience: stripKeys(draft.experience),
    projects: stripKeys(draft.projects),
  };
}
