import { Suspense } from "react";
import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { MatchList } from "@/components/matching/match-list";
import "./matches.css";
export const metadata: Metadata = {
  title: "Founder matches | Proofr Outreach",
  description:
    "Explore Indian startup founders with evidence-backed reasons to connect.",
};
export default function MatchesPage() {
  return (
    <WorkspaceShell page="matches">
      <main id="main" className="main-content matches-main">
        <Suspense fallback={<p role="status">Loading founder workspace…</p>}>
          <MatchList />
        </Suspense>
      </main>
    </WorkspaceShell>
  );
}
