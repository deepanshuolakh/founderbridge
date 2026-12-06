"use client";
// Document navigation preserves the unsaved-edit warning.
/* eslint-disable @next/next/no-html-link-for-pages */
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  draftResponseSchema,
  editDraftSchema,
  type SavedDraft,
} from "@/lib/drafts/schema";
import { dateLabel } from "../matching/shared";
import { CreateDraft, contextMessages } from "./create-draft";
import { SendTest } from "../outreach/send-test";
import {
  clearEditorRecovery,
  readEditorRecovery,
  writeEditorRecovery,
  type EditorRecovery,
} from "./editor-recovery";
async function fetchDraft(id: string, signal?: AbortSignal) {
  const response = await fetch(`/api/drafts/${encodeURIComponent(id)}`, {
    cache: "no-store",
    signal,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "Could not load this draft.");
  return draftResponseSchema.parse(body).draft;
}
export function DraftEditor() {
  const { id } = useParams<{ id: string }>();
  return <Editor key={id} id={id} />;
}
function Editor({ id }: { id: string }) {
  const [draft, setDraft] = useState<SavedDraft | null>(null),
    [loading, setLoading] = useState(true),
    [loadError, setLoadError] = useState("");
  const [subject, setSubject] = useState(""),
    [body, setBody] = useState(""),
    [revision, setRevision] = useState(1),
    [saving, setSaving] = useState(false),
    [sending, setSending] = useState(false),
    [reloading, setReloading] = useState(false),
    [conflict, setConflict] = useState(false),
    [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({}),
    [preview, setPreview] = useState(false),
    [recovery, setRecovery] = useState<EditorRecovery | null>(null),
    [recoveryUnavailable, setRecoveryUnavailable] = useState(false);
  const dirty = Boolean(
    draft && (subject !== draft.subject || body !== draft.body),
  );
  const needsReload = conflict || Boolean(draft && revision !== draft.revision);
  function forget() {
    try {
      clearEditorRecovery(window.sessionStorage, id);
      setRecoveryUnavailable(false);
    } catch {
      setRecoveryUnavailable(true);
    }
    setRecovery(null);
  }
  function apply(data: SavedDraft) {
    setDraft(data);
    setSubject(data.subject);
    setBody(data.body);
    setRevision(data.revision);
    setConflict(false);
    setErrors({});
  }
  function offer(data: SavedDraft) {
    try {
      const candidate = readEditorRecovery(window.sessionStorage, id);
      if (
        candidate &&
        (candidate.subject !== data.subject || candidate.body !== data.body)
      )
        setRecovery(candidate);
      else forget();
    } catch {
      setRecoveryUnavailable(true);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    fetchDraft(id, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          apply(data);
          offer(data);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Could not load this draft.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
    // Initial response supplies all data; explicit reloads handle subsequent reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function edit(nextSubject: string, nextBody: string) {
    setSubject(nextSubject);
    setBody(nextBody);
    setMessage("");
    setErrors({});
    try {
      if (draft && nextSubject === draft.subject && nextBody === draft.body)
        clearEditorRecovery(window.sessionStorage, id);
      else
        writeEditorRecovery(window.sessionStorage, id, {
          subject: nextSubject,
          body: nextBody,
          revision,
        });
      setRecoveryUnavailable(false);
    } catch {
      setRecoveryUnavailable(true);
    }
  }
  async function reload(discardEdits = false) {
    if (reloading || saving || sending) return;
    setReloading(true);
    if (!draft) setLoading(true);
    try {
      const data = await fetchDraft(id);
      apply(data);
      // A retry after the initial load failed must still offer tab recovery.
      // Only the explicitly labelled replacement action may discard it.
      if (discardEdits) forget();
      else offer(data);
      setLoadError("");
      setMessage("Latest saved draft loaded.");
    } catch (error) {
      const reason =
        error instanceof Error
          ? error.message
          : "Could not load the saved draft.";
      if (draft) setMessage(`${reason} Your current edits are still here.`);
      else setLoadError(reason);
    } finally {
      setReloading(false);
      setLoading(false);
    }
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving || sending || reloading || needsReload || recovery) return;
    const parsed = editDraftSchema.safeParse({
      subject,
      body,
      expectedRevision: revision,
    });
    if (!parsed.success) {
      const fields = Object.fromEntries(
        parsed.error.issues.map((issue) => [
          String(issue.path[0]),
          issue.message,
        ]),
      );
      setErrors(fields);
      setPreview(false);
      setMessage("Please correct the highlighted fields.");
      requestAnimationFrame(() =>
        document.getElementById(`draft-${Object.keys(fields)[0]}`)?.focus(),
      );
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/drafts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) setConflict(true);
        if (result.fields) setErrors(result.fields);
        throw new Error(
          result.error ||
            "Could not save the draft. Your edits are still here.",
        );
      }
      apply(draftResponseSchema.parse(result).draft);
      forget();
      setMessage("Draft saved. Saving does not send an email.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save. Your edits are still here.",
      );
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setMessage(
        dirty
          ? "Current text copied. Save your edits to keep them."
          : "Saved draft copied. Copying does not send an email.",
      );
    } catch {
      setMessage(
        "Could not access the clipboard. You can select and copy the draft text.",
      );
    }
  }
  if (loading)
    return (
      <div className="match-state" role="status">
        Loading saved draft…
      </div>
    );
  if (loadError || !draft)
    return (
      <div className="match-state" role="alert">
        <h1>We couldn’t load this draft</h1>
        <p>{loadError}</p>
        <button className="match-primary" onClick={() => void reload()}>
          Try again
        </button>
        <a className="clear-filters" href="/drafts">
          Back to saved drafts
        </a>
      </div>
    );
  const founder = draft.snapshot.match.founder;
  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;
  return (
    <>
      <a className="back-to-matches" href={`/drafts?founderId=${founder.id}`}>
        ← Drafts for {founder.name}
      </a>
      <div className="matches-heading">
        <div>
          <p className="eyebrow">YOUR WORDS. A CONSIDERED INTRODUCTION.</p>
          <h1>
            Make it personal<span>.</span>
          </h1>
          <p>
            For {founder.name} · {founder.company.name}
          </p>
        </div>
        <span className="draft-unsent">
          Saved draft · Review before testing
        </span>
      </div>
      <p
        className={`draft-context ${draft.contextStatus !== "CURRENT" ? "context-changed" : ""}`}
      >
        {contextMessages[draft.contextStatus]}
      </p>
      <div className="draft-editor-layout">
        <div>
          <form className="draft-compose" onSubmit={save} noValidate>
            {recovery && (
              <div className="draft-recovery" role="status">
                <strong>Unsaved edits found in this tab</strong>
                <p>Restore your edits or keep the saved version.</p>
                <button
                  type="button"
                  className="match-primary"
                  onClick={() => {
                    setSubject(recovery.subject);
                    setBody(recovery.body);
                    setRevision(recovery.revision);
                    setRecovery(null);
                  }}
                >
                  Restore edits
                </button>
                <button
                  type="button"
                  className="draft-text-button"
                  onClick={forget}
                >
                  Discard unsaved edits
                </button>
              </div>
            )}
            <div
              className="draft-editor-tabs"
              role="group"
              aria-label="Email view"
            >
              <button
                type="button"
                aria-pressed={!preview}
                onClick={() => setPreview(false)}
              >
                Edit draft
              </button>
              <button
                type="button"
                aria-pressed={preview}
                onClick={() => setPreview(true)}
              >
                Preview email
              </button>
            </div>
            {preview ? (
              <div className="draft-preview">
                <span>SUBJECT</span>
                <h2>{subject}</h2>
                <div>{body}</div>
              </div>
            ) : (
              <fieldset
                disabled={saving || sending || reloading || recovery !== null}
              >
                <legend className="sr-only">Edit email draft</legend>
                <label htmlFor="draft-subject">Subject</label>
                <input
                  id="draft-subject"
                  name="subject"
                  maxLength={200}
                  value={subject}
                  onChange={(event) => edit(event.target.value, body)}
                  aria-invalid={Boolean(errors.subject)}
                  aria-describedby={
                    errors.subject ? "draft-subject-error" : undefined
                  }
                />
                {errors.subject && (
                  <p id="draft-subject-error" className="draft-error">
                    {errors.subject}
                  </p>
                )}
                <label htmlFor="draft-body">Email body</label>
                <textarea
                  id="draft-body"
                  name="body"
                  rows={18}
                  maxLength={6000}
                  value={body}
                  onChange={(event) => edit(subject, event.target.value)}
                  aria-invalid={Boolean(errors.body)}
                  aria-describedby={
                    errors.body ? "draft-body-error" : "draft-review-hint"
                  }
                />
                {errors.body && (
                  <p id="draft-body-error" className="draft-error">
                    {errors.body}
                  </p>
                )}
                <p id="draft-review-hint" className="draft-field-hint">
                  Check your wording and every factual claim. Manual edits are
                  yours to review.
                </p>
              </fieldset>
            )}
            <p className="draft-field-hint">
              {wordCount} {wordCount === 1 ? "word" : "words"}
              {wordCount > 250
                ? " · Consider shortening this to under 250 words for a concise first email."
                : " · Keep your first email brief and specific."}
            </p>
            <div className="draft-save-bar">
              <div>
                <strong>
                  {saving
                    ? "Saving…"
                    : reloading
                      ? "Loading saved draft…"
                      : dirty
                        ? "You have unsaved edits"
                        : "All changes saved"}
                </strong>
                <span>
                  Revision {draft.revision} · Saved{" "}
                  {new Date(draft.updatedAt).toLocaleString()}
                </span>
              </div>
              <button
                type="submit"
                className="match-primary"
                disabled={
                  saving ||
                  sending ||
                  reloading ||
                  !dirty ||
                  needsReload ||
                  recovery !== null
                }
              >
                Save draft
              </button>
            </div>
            <div className="draft-secondary-actions">
              <button
                type="button"
                disabled={saving || sending || reloading || recovery !== null}
                onClick={() => void copy()}
              >
                Copy current text
              </button>
              <button
                type="button"
                disabled={saving || sending || reloading || recovery !== null}
                onClick={() =>
                  edit(draft.generatedSubject, draft.generatedBody)
                }
              >
                Replace with original suggestion
              </button>
            </div>
            {message && (
              <p className="draft-message" role="status">
                {message}
              </p>
            )}
            {needsReload && (
              <div className="draft-error" role="alert">
                <p>
                  A newer saved version exists. Copy any edits you want to keep
                  before loading it.
                </p>
                <button
                  type="button"
                  className="draft-text-button"
                  disabled={reloading || sending}
                  onClick={() => void reload(true)}
                >
                  Load latest saved draft (replaces edits)
                </button>
              </div>
            )}
            {recoveryUnavailable && (
              <p className="draft-error">
                Browser edit recovery is unavailable. Database saves remain
                available; save before leaving.
              </p>
            )}
          </form>
          <SendTest
            key={`${draft.id}:${draft.revision}`}
            draftId={draft.id}
            revision={draft.revision}
            disabled={
              dirty || saving || reloading || recovery !== null || needsReload
            }
            current={draft.contextStatus === "CURRENT"}
            onBusy={setSending}
          />
          <CreateDraft
            founderId={founder.id}
            profileRevision={
              draft.contextStatus === "FOUNDER_UNAVAILABLE"
                ? null
                : draft.currentProfileRevision
            }
            disabled={
              dirty || saving || sending || reloading || recovery !== null
            }
            onRefresh={() => void reload()}
          />
        </div>
        <aside className="draft-evidence">
          <section className="detail-card">
            <p className="eyebrow">THE FACTS BEHIND THIS DRAFT</p>
            <h2>Context you can check</h2>
            <p className="detail-intro">
              Background revision {draft.profileRevision} · Captured{" "}
              {dateLabel(draft.snapshot.capturedAt)}. This snapshot stays with
              the draft.
            </p>
            {!draft.snapshot.match.sharedPoints && (
              <p className="draft-no-shared">
                No shared personal background was supported. This draft makes no
                claim of a personal connection.
              </p>
            )}
            {draft.snapshot.usedFacts.map((fact, index) => (
              <div className="draft-used-fact" key={`${fact.label}-${index}`}>
                <span>
                  {fact.origin === "PROFILE"
                    ? "Your saved background"
                    : fact.origin === "SHARED_BACKGROUND"
                      ? "Shared background"
                      : "Company fit"}
                </span>
                <h3>{fact.label}</h3>
                <p>{fact.text}</p>
                {fact.sources.map((source, i) => (
                  <a
                    key={`${source.url}-${i}`}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Evidence ↗ · Reviewed {dateLabel(source.reviewedAt)}
                  </a>
                ))}
              </div>
            ))}
            <a className="match-secondary" href={`/founders/${founder.id}`}>
              View founder background ↗
            </a>
          </section>
          <section className="detail-card">
            <h2>Generation details</h2>
            <p className="detail-intro">
              {draft.generator === "OLLAMA_PLAN"
                ? `Local AI · ${draft.model}`
                : "Evidence-based generator"}
            </p>
            <p className="detail-intro">
              {draft.generator === "OLLAMA_PLAN"
                ? "The local model selects supported facts and email structure. Factual wording is assembled from saved evidence, then you can edit it."
                : "Built from saved facts and supported connections. No model was used for this version."}
            </p>
            <p className="detail-intro">
              {draft.edited
                ? "This version includes your edits."
                : "This is the original generated suggestion."}
            </p>
            <p className="draft-field-hint">
              Saving and copying never send an email. The separate self-test
              control sends only to your configured inbox and keeps a test
              record.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
