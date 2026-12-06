import { Suspense } from "react";
import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { OutreachList } from "@/components/outreach/outreach-list";
import "../matches/matches.css";
import "../drafts/drafts.css";
import "./outreach.css";
export const metadata: Metadata = {
  title: "Outreach tracker | Proofr Outreach",
};
export default function OutreachPage() {
  return (
    <WorkspaceShell page="outreach">
      <main id="main" className="main-content matches-main">
        <Suspense fallback={<p role="status">Loading tracker…</p>}>
          <OutreachList />
        </Suspense>
      </main>
    </WorkspaceShell>
  );
}
