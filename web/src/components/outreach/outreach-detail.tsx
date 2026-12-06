"use client";
/* eslint-disable @next/next/no-html-link-for-pages */
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  attemptResponseSchema,
  updateOutreachSchema,
  type SendAttempt,
} from "@/lib/outreach/schema";
import { useResource } from "../matching/use-resource";
import { attemptMessage, statusLabels, outcomeLabels } from "./shared";
export function OutreachDetail() {
  const { id } = useParams<{ id: string }>();
  const [refresh, setRefresh] = useState(0);
  const resource = useResource(
    `/api/outreach/${encodeURIComponent(id)}`,
    attemptResponseSchema,
    refresh,
  );
  return resource.loading ? (
    <p role="status">Loading test record…</p>
  ) : resource.error ? (
    <div className="match-state" role="alert">
      <h1>Couldn’t load this test</h1>
      <p>{resource.error}</p>
      <button
        className="match-primary"
        onClick={() => setRefresh((v) => v + 1)}
      >
        Try again
      </button>
      <a href="/outreach">Back to tracker</a>
    </div>
  ) : (
    resource.data && <Record key={id} original={resource.data.attempt} />
  );
}
function Record({ original }: { original: SendAttempt }) {
  const [record, setRecord] = useState(original),
    [outcome, setOutcome] = useState(original.outcome),
    [notes, setNotes] = useState(original.notes),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [conflict, setConflict] = useState(false);
  const dirty = outcome !== record.outcome || notes !== record.notes;
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function reload() {
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/outreach/${record.id}`, {
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error || "Could not refresh the record.");
      const saved = attemptResponseSchema.parse(body).attempt;
      setRecord(saved);
      setNotes(saved.notes);
      setOutcome(saved.outcome);
      setConflict(false);
      setMessage("Latest saved record loaded.");
    } catch {
      setMessage("Could not refresh. Your current notes are still here.");
    } finally {
      setBusy(false);
    }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy || conflict) return;
    const input = updateOutreachSchema.safeParse({
      outcome,
      notes,
      expectedRevision: record.revision,
    });
    if (!input.success) {
      setMessage("Check the outcome and keep notes under 2,000 characters.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/outreach/${record.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.data),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) setConflict(true);
        throw new Error(
          result.error || "Could not save. Your notes are still here.",
        );
      }
      const saved = attemptResponseSchema.parse(result).attempt;
      setRecord(saved);
      setNotes(saved.notes);
      setOutcome(saved.outcome);
      setMessage("Outcome and notes saved.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save. Your notes are still here.",
      );
    } finally {
      setBusy(false);
    }
  }
  const receiptAllowed = ["ACCEPTED", "UNKNOWN"].includes(record.status);
  return (
    <>
      <a className="back-to-matches" href="/outreach">
        ← Back to tracker
      </a>
      <div className="matches-heading">
        <div>
          <p className="eyebrow">A TEST, WITH ITS ORIGINAL CONTEXT</p>
          <h1>
            Follow the outcome<span>.</span>
          </h1>
          <p>
            Intended for {record.founderName} · {record.companyName}. The
            founder was not contacted.
          </p>
        </div>
        <span className={`test-status test-${record.status.toLowerCase()}`}>
          {statusLabels[record.status]}
        </span>
      </div>
      <p className="draft-context">{attemptMessage(record)}</p>
      <div className="draft-editor-layout">
        <div>
          <section className="detail-card">
            <h2>The exact test email</h2>
            <p className="test-recipient">
              From: {record.sender}
              <br />
              To: {record.recipient}
            </p>
            <p className="draft-field-hint">
              Saved draft revision {record.draftRevision} · Requested{" "}
              {new Date(record.createdAt).toLocaleString()}
            </p>
            <div className="draft-preview">
              <h2>{record.subject}</h2>
              <div>{record.body}</div>
            </div>
            <details className="test-technical">
              <summary>Message reference</summary>
              <p>{record.messageId}</p>
            </details>
            <a className="match-secondary" href={`/drafts/${record.draftId}`}>
              Open current editable draft ↗
            </a>
          </section>
          <form className="draft-compose outcome-form" onSubmit={save}>
            <h2>What happened in your inbox?</h2>
            <p className="draft-field-hint">
              These are your observations. No automatic open, reply or inbox
              monitoring is running.
            </p>
            <fieldset disabled={busy}>
              <label htmlFor="test-outcome">Inbox outcome</label>
              <select
                id="test-outcome"
                value={outcome}
                onChange={(e) =>
                  setOutcome(e.target.value as SendAttempt["outcome"])
                }
              >
                {Object.entries(outcomeLabels).map(([value, label]) => (
                  <option
                    key={value}
                    value={value}
                    disabled={!receiptAllowed && value !== "NOT_RECORDED"}
                  >
                    {label}
                  </option>
                ))}
              </select>
              <label htmlFor="test-notes">Notes</label>
              <textarea
                id="test-notes"
                rows={5}
                maxLength={2000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="For example: received in Inbox; subject and formatting look correct."
              />
            </fieldset>
            <div className="draft-save-bar">
              <span>{dirty ? "Unsaved changes" : "All changes saved"}</span>
              <button
                className="match-primary"
                disabled={busy || !dirty || conflict}
              >
                {busy ? "Saving…" : "Save outcome and notes"}
              </button>
            </div>
            {message && (
              <p role="status" className="draft-message">
                {message}
              </p>
            )}
            {conflict && (
              <p className="draft-error">
                Copy notes you want to keep before replacing them with the
                latest saved version.
              </p>
            )}
            <button
              className="draft-text-button"
              type="button"
              disabled={busy || (dirty && !conflict)}
              onClick={reload}
            >
              {conflict
                ? "Load latest record (replaces unsaved notes)"
                : "Refresh saved record"}
            </button>
          </form>
        </div>
        <aside>
          <section className="detail-card">
            <p className="eyebrow">TEST HISTORY</p>
            <h2>What we recorded</h2>
            <ol className="outreach-timeline">
              {record.events.map((event) => (
                <li key={event.id}>
                  <strong>
                    {
                      {
                        REVIEWED: "Saved email reviewed; test reserved",
                        SMTP_ACCEPTED: "Gmail accepted the test",
                        SMTP_FAILED: "Test send rejected",
                        SMTP_UNKNOWN: "Send result uncertain",
                        USER_UPDATE: "You updated the inbox outcome / notes",
                      }[event.kind]
                    }
                  </strong>
                  <time dateTime={event.createdAt}>
                    {new Date(event.createdAt).toLocaleString()}
                  </time>
                  {event.outcome && <p>{outcomeLabels[event.outcome]}</p>}
                  {event.notes && (
                    <p className="outreach-note">{event.notes}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}
