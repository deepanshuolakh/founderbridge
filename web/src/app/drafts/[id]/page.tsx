import { Suspense } from "react";
import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { DraftEditor } from "@/components/drafts/draft-editor";
import "../../matches/matches.css";
import "../drafts.css";
import "../../outreach/outreach.css";
export const metadata: Metadata = {
  title: "Review email draft | Proofr Outreach",
};
export default function DraftPage() {
  return (
    <WorkspaceShell page="drafts">
      <main id="main" className="main-content matches-main">
        <Suspense fallback={<p role="status">Loading draft editor…</p>}>
          <DraftEditor />
        </Suspense>
      </main>
    </WorkspaceShell>
  );
}
