import type { Workspace } from "./schema";
export function workspaceNextAction(data: Workspace) {
  if (!data.profile)
    return {
      href: "/profile",
      label: "Add your background",
      note: "Start with your real skills and interests. Your background makes the ranking personal.",
    };
  if (!data.drafts.current)
    return data.drafts.total
      ? {
          href: "/matches",
          label: "Create an updated introduction",
          note: `${data.drafts.needsReview} saved draft(s) need updated context. Explore current matches and create a fresh draft; earlier drafts and test results stay in your history.`,
        }
      : {
          href: "/matches",
          label: "Find your common ground",
          note: `${data.catalog.sharedMatches} founders have supported shared background with your saved profile. Explore every reason and its source.`,
        };
  if (!data.tests.total)
    return {
      href: "/drafts",
      label: "Review a saved draft",
      note: "You have drafts matching your current background and evidence. Review and save your wording before a test to your own inbox.",
    };
  if (data.tests.inboxConfirmed)
    return {
      href: "/matches",
      label: "Explore your next connection",
      note: "Your history includes a confirmed inbox test. Keep reviewing each new introduction and its current evidence; previous receipt is not a delivery guarantee for future tests.",
    };
  return {
    href: "/outreach",
    label: "Review your test results",
    note: "Check your inbox and record what happened. Gmail acceptance and inbox receipt are tracked separately.",
  };
}
