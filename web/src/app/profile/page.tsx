import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { ProfileForm } from "@/components/profile/profile-form";
import "./profile.css";

export const metadata: Metadata = {
  title: "Your background | Proofr Outreach",
  description: "Build and edit the background behind your next introduction.",
};
export default function ProfilePage() {
  return (
    <WorkspaceShell page="profile">
      <main id="main" className="main-content profile-main">
        <ProfileForm />
      </main>
    </WorkspaceShell>
  );
}
