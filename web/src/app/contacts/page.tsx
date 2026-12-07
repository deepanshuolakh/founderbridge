import type { Metadata } from "next";
import { WorkspaceShell } from "@/components/workspace-shell";
import { ContactList } from "@/components/contacts/contact-list";
import "../matches/matches.css";
import "./contacts.css";
export const metadata: Metadata = {
  title: "Private contacts | Proofr Outreach",
};
export default function ContactsPage() {
  return (
    <WorkspaceShell page="contacts">
      <main id="main" className="main-content matches-main">
        <ContactList />
      </main>
    </WorkspaceShell>
  );
}
