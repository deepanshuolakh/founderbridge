import { WorkspaceShell } from "@/components/workspace-shell";
import { WorkspaceDashboard } from "@/components/workspace-dashboard";
import "./matches/matches.css";
import "./drafts/drafts.css";
import "./workspace.css";

export default function Home() {
  return (
    <WorkspaceShell page="overview">
      <main id="main" className="main-content dashboard-main">
        <WorkspaceDashboard />
      </main>
    </WorkspaceShell>
  );
}
