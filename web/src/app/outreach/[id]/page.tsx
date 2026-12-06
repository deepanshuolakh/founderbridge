import { Suspense } from "react";
import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { OutreachDetail } from "@/components/outreach/outreach-detail";
import "../../matches/matches.css";
import "../../drafts/drafts.css";
import "../outreach.css";
export const metadata: Metadata = { title: "Test outcome | Proofr Outreach" };
export default function OutcomePage() {
  return (
    <WorkspaceShell page="outreach">
      <main id="main" className="main-content matches-main">
        <Suspense fallback={<p role="status">Loading test…</p>}>
          <OutreachDetail />
        </Suspense>
      </main>
    </WorkspaceShell>
  );
}
