"use client";
// Full document navigation lets the profile form warn before discarding unsaved edits.
/* eslint-disable @next/next/no-html-link-for-pages */
import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icon";

const navigation: {
  label: string;
  href: string;
  icon: IconName;
  key: string;
}[] = [
  { label: "Overview", href: "/", icon: "grid", key: "overview" },
  {
    label: "Your background",
    href: "/profile",
    icon: "people",
    key: "profile",
  },
  { label: "Founder matches", href: "/matches", icon: "spark", key: "matches" },
  {
    label: "Company contacts",
    href: "/contacts",
    icon: "people",
    key: "contacts",
  },
  { label: "Saved drafts", href: "/drafts", icon: "mail", key: "drafts" },
  {
    label: "Outreach tracker",
    href: "/outreach",
    icon: "route",
    key: "outreach",
  },
  {
    label: "How it works",
    href: "/demo#workflow",
    icon: "route",
    key: "workflow",
  },
  {
    label: "Explore the demo",
    href: "/demo#matches",
    icon: "grid",
    key: "demo",
  },
  {
    label: "Email preview",
    href: "/demo#email-preview",
    icon: "mail",
    key: "email-preview",
  },
];
export function WorkspaceShell({
  page,
  children,
}: {
  page:
    | "overview"
    | "profile"
    | "matches"
    | "drafts"
    | "outreach"
    | "contacts"
    | "demo";
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<string>(page);
  return (
    <div className="workspace">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Workspace navigation">
        <a className="brand" href="/" aria-label="Proofr Outreach home">
          <span className="brand-symbol" aria-hidden="true">
            ✳
          </span>
          <span>
            proofr<span className="brand-dot">.</span>
            <small>OUTREACH</small>
          </span>
        </a>
        <button
          className="mobile-menu"
          aria-expanded={open}
          aria-controls="workspace-nav"
          aria-label={open ? "Close navigation" : "Open navigation"}
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? "close" : "menu"} />
        </button>
        <div className={`sidebar-content ${open ? "is-open" : ""}`}>
          <p className="nav-label">YOUR WORKSPACE</p>
          <nav id="workspace-nav">
            {navigation.map((item) => (
              <a
                key={item.key}
                href={item.href}
                className={`nav-item ${active === item.key ? "is-active" : ""}`}
                aria-current={active === item.key ? "page" : undefined}
                onClick={() => {
                  // Cross-page navigation may be cancelled by the unsaved-edit
                  // warning. Only update the current page's section locally.
                  if (
                    page === "demo" &&
                    ["overview", "workflow", "demo", "email-preview"].includes(
                      item.key,
                    )
                  ) {
                    setActive(item.key);
                  }
                  setOpen(false);
                }}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
                {active === item.key && <span className="nav-active-dot" />}
              </a>
            ))}
          </nav>
          <div className="sidebar-note">
            <span className="note-spark" aria-hidden="true">
              ✳
            </span>
            <p>
              A little context.
              <br />
              <strong>A better connection.</strong>
            </p>
            <span>Good outreach starts with something real in common.</span>
            <a href="/demo#workflow">
              See the approach <Icon name="arrow" size={16} />
            </a>
          </div>
          <div className="sidebar-bottom">
            <span className="workspace-avatar">P</span>
            <div>
              <strong>Personal workspace</strong>
              <span>Saved on this computer</span>
            </div>
            <span className="online-dot" />
          </div>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <Icon name="chevron" size={12} />
            <strong>
              {page === "profile"
                ? "Your background"
                : page === "matches"
                  ? "Founder matches"
                  : page === "drafts"
                    ? "Saved drafts"
                    : page === "contacts"
                      ? "Company contacts"
                      : page === "outreach"
                        ? "Outreach tracker"
                        : page === "demo"
                          ? "Design demo"
                          : "Overview"}
            </strong>
          </div>
          <div className="topbar-right">
            <span className="preview-badge">
              <span />
              {page === "profile"
                ? "Your profile"
                : page === "matches"
                  ? "Sourced catalog"
                  : page === "drafts"
                    ? "Review before a self-test"
                    : page === "contacts"
                      ? "Private research leads"
                      : page === "outreach"
                        ? "Self-tests only"
                        : page === "demo"
                          ? "Fictional demo"
                          : "Local workspace"}
            </span>
            <span className="user-avatar" aria-label="Your workspace">
              Y
            </span>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}
