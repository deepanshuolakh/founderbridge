import type { Metadata } from "next";
import WorkspacePreview from "@/components/workspace-preview";
export const metadata: Metadata = {
  title: "Fictional design demo | Proofr Outreach",
};
export default function DemoPage() {
  return <WorkspacePreview />;
}
