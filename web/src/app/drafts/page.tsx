import { Suspense } from "react";
import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { DraftList } from "@/components/drafts/draft-list";
import "../matches/matches.css";
import "./drafts.css";
export const metadata: Metadata = { title: "Saved drafts | Proofr Outreach" };
export default function DraftsPage() {
  return (
    <WorkspaceShell page="drafts">
      <main id="main" className="main-content matches-main">
        <Suspense fallback={<p role="status">Loading drafts…</p>}>
          <DraftList />
        </Suspense>
      </main>
    </WorkspaceShell>
  );
}
