import { Suspense } from "react";
import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { FounderDetails } from "@/components/matching/founder-details";
import "../../matches/matches.css";
import "../../drafts/drafts.css";
export const metadata: Metadata = {
  title: "Founder background | Proofr Outreach",
  description:
    "Published founder experience, company background and relevance evidence.",
};
export default function FounderPage() {
  return (
    <WorkspaceShell page="matches">
      <main id="main" className="main-content matches-main">
        <Suspense fallback={<p role="status">Loading founder workspace…</p>}>
          <FounderDetails />
        </Suspense>
      </main>
    </WorkspaceShell>
  );
}
