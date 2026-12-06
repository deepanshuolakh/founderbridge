"use client";
/* eslint-disable @next/next/no-html-link-for-pages */
import { useState } from "react";
import { workspaceSchema, type Workspace } from "@/lib/workspace/schema";
import { modelStatusSchema } from "@/lib/drafts/schema";
import { sendingStatusSchema } from "@/lib/outreach/schema";
import { useResource } from "./matching/use-resource";
import { dateLabel } from "./matching/shared";
import { statusLabels, outcomeLabels } from "./outreach/shared";
import { Icon } from "./icon";

function nextAction(data: Workspace) {
  if (!data.profile)
    return {
      href: "/profile",
      label: "Add your background",
      note: "Start with your real skills and interests. Your background makes the ranking personal.",
    };
  if (!data.drafts.total)
    return {
      href: "/matches",
      label: "Find your common ground",
      note: `${data.catalog.sharedMatches} founders have supported shared background with your saved profile. Explore every reason and its source.`,
    };
  if (!data.tests.total)
    return {
      href: "/drafts",
      label: "Review a saved draft",
      note: "Your drafts are ready to review. Save your wording before a test to your own inbox.",
    };
  return {
    href: "/outreach",
    label: "Review your test results",
    note: "Check your inbox and record what happened. Gmail acceptance and inbox receipt are tracked separately.",
  };
}
export function WorkspaceDashboard() {
  const [refresh, setRefresh] = useState(0);
  const workspace = useResource("/api/workspace", workspaceSchema, refresh);
  const model = useResource("/api/ai/status", modelStatusSchema, refresh);
  const mail = useResource("/api/sending/status", sendingStatusSchema, refresh);
  if (workspace.loading)
    return (
      <div className="match-state" role="status">
        Loading your workspace…
      </div>
    );
  if (workspace.error || !workspace.data)
    return (
      <div className="match-state" role="alert">
        <h1>Your workspace couldn’t load</h1>
        <p>{workspace.error}</p>
        <button
          className="match-primary"
          onClick={() => setRefresh((v) => v + 1)}
        >
          Try again
        </button>
      </div>
    );
  const data = workspace.data,
    next = nextAction(data);
  const steps = [
    {
      title: "Your background",
      text: data.profile
        ? `Saved revision ${data.profile.revision}`
        : "Add the facts that make your story yours",
      href: "/profile",
      icon: "people" as const,
      done: !!data.profile,
    },
    {
      title: "Founder connections",
      text: data.profile
        ? `${data.catalog.sharedMatches} with supported shared background`
        : `${data.catalog.eligible} sourced founders to explore`,
      href: "/matches",
      icon: "spark" as const,
      done: data.drafts.total > 0,
    },
    {
      title: "Your words",
      text: `${data.drafts.total} saved ${data.drafts.total === 1 ? "draft" : "drafts"}, each with its original evidence`,
      href: "/drafts",
      icon: "mail" as const,
      done: data.drafts.total > 0,
    },
    {
      title: "A safe first test",
      text: data.tests.inboxConfirmed
        ? `${data.tests.inboxConfirmed} inbox ${data.tests.inboxConfirmed === 1 ? "receipt" : "receipts"} confirmed by you`
        : data.tests.total
          ? "Review test results and check your inbox"
          : "Send only to yourself after reviewing",
      href: "/outreach",
      icon: "route" as const,
      done: data.tests.inboxConfirmed > 0,
    },
  ];
  return (
    <>
      <section className="dashboard-hero">
        <div>
          <p className="eyebrow">
            {data.profile
              ? `WELCOME BACK, ${data.profile.name.toUpperCase()}`
              : "YOUR STORY. YOUR NEXT CHAPTER."}
          </p>
          <h1>
            A little context.
            <br />A better <em>hello.</em>
          </h1>
          <p className="dashboard-intro">
            A real founder. A reason to connect. An email that sounds like you.
          </p>
          <p className="dashboard-next">{next.note}</p>
          <div className="hero-actions">
            <a className="button button-primary" href={next.href}>
              {next.label}
              <Icon name="arrow" size={18} />
            </a>
            <a className="quiet-link" href="/matches">
              Explore founders ↗
            </a>
          </div>
        </div>
        <aside
          id="workflow"
          className="dashboard-journey"
          aria-label="Your workflow"
        >
          <p className="eyebrow">ONE THOUGHTFUL STEP AT A TIME</p>
          <ol>
            {steps.map((step, i) => (
              <li key={step.href}>
                <a href={step.href}>
                  <span
                    className={`journey-number ${step.done ? "journey-done" : ""}`}
                  >
                    {step.done ? <Icon name="check" size={16} /> : `0${i + 1}`}
                  </span>
                  <span>
                    <strong>{step.title}</strong>
                    <small>{step.text}</small>
                  </span>
                  <Icon name="chevron" size={14} />
                </a>
              </li>
            ))}
          </ol>
          <p className="dashboard-local">
            <Icon name="globe" size={13} /> Your work stays on this computer.
            Test emails go only to you.
          </p>
        </aside>
      </section>
      <section className="dashboard-stats" aria-label="Live workspace counts">
        {[
          [
            data.catalog.companies,
            "Companies in the catalog",
            "Published sources, reviewed with care",
          ],
          [
            data.catalog.eligible,
            "Eligible founders",
            `${data.catalog.founders} sourced; ${data.catalog.withheld} withheld for review`,
          ],
          [
            data.drafts.total,
            "Saved drafts",
            "Original context kept with every version",
          ],
          [
            data.tests.accepted,
            "Tests accepted by Gmail",
            `${data.tests.inboxConfirmed} inbox receipts confirmed by you`,
          ],
        ].map(([value, title, note]) => (
          <article key={String(title)}>
            <strong>{value}</strong>
            <h2>{title}</h2>
            <p>{note}</p>
          </article>
        ))}
      </section>
      <div className="dashboard-toolbar">
        <p>Real workspace activity · Updated {dateLabel(data.evaluatedAt)}</p>
        <button
          type="button"
          className="draft-text-button"
          onClick={() => setRefresh((v) => v + 1)}
        >
          Refresh workspace ↻
        </button>
      </div>
      <section className="dashboard-panels">
        <article className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <p className="eyebrow">YOUR VOICE, IN PROGRESS</p>
              <h2>Recent drafts</h2>
            </div>
            <a href="/drafts">View all ↗</a>
          </div>
          {data.drafts.recent.length ? (
            <ul>
              {data.drafts.recent.map((draft) => (
                <li key={draft.id}>
                  <a href={`/drafts/${draft.id}`}>
                    <span>
                      <strong>{draft.subject}</strong>
                      <small>
                        Revision {draft.revision} · Saved{" "}
                        {dateLabel(draft.updatedAt)}
                      </small>
                    </span>
                    <Icon name="arrow" size={16} />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="dashboard-empty">
              <Icon name="mail" size={27} />
              <h3>Your first introduction starts here</h3>
              <p>
                Find a founder, check the evidence, and create a short draft in
                your own voice.
              </p>
              <a href="/matches">Explore the sourced catalog →</a>
            </div>
          )}
        </article>
        <article className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <p className="eyebrow">A CLEAR RECORD OF WHAT HAPPENED</p>
              <h2>Test history</h2>
            </div>
            <a href="/outreach">Open tracker ↗</a>
          </div>
          {data.tests.recent.length ? (
            <ul>
              {data.tests.recent.map((test) => (
                <li key={test.id}>
                  <a href={`/outreach/${test.id}`}>
                    <span>
                      <strong>
                        {test.founderName} · {test.companyName}
                      </strong>
                      <small>
                        {statusLabels[test.status]} ·{" "}
                        {outcomeLabels[test.outcome]}
                      </small>
                    </span>
                    <Icon name="arrow" size={16} />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="dashboard-empty">
              <Icon name="route" size={27} />
              <h3>No tests sent yet</h3>
              <p>
                After reviewing a saved draft, send a test to your own inbox.
                Founders are never recipients.
              </p>
              <a href="/drafts">Review your drafts →</a>
            </div>
          )}
        </article>
      </section>
      <section className="dashboard-status" aria-label="Local tools">
        <div>
          <span
            className={`tool-dot ${model.data?.available ? "tool-ready" : ""}`}
          />
          <p>
            <strong>
              {model.loading
                ? "Checking local AI…"
                : model.error
                  ? "Local AI status unavailable"
                  : model.data?.available
                    ? "Local model available"
                    : "Local model needs attention"}
            </strong>
            <span>
              {model.data?.available
                ? "Qwen3 runs on this computer"
                : "Evidence-based drafting is also available"}
            </span>
          </p>
        </div>
        <div>
          <span
            className={`tool-dot ${mail.data?.configured ? "tool-ready" : ""}`}
          />
          <p>
            <strong>
              {mail.loading
                ? "Checking email setup…"
                : mail.error
                  ? "Email setup status unavailable"
                  : mail.data?.configured
                    ? "Self-test email configured"
                    : "Self-test email needs setup"}
            </strong>
            <span>Only your configured inbox can receive tests</span>
          </p>
        </div>
        <a href="/demo">Explore the fictional design demo ↗</a>
      </section>
    </>
  );
}
