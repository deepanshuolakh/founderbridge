"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  draftResponseSchema,
  modelStatusSchema,
  type SavedDraft,
} from "@/lib/drafts/schema";
import { useResource } from "../matching/use-resource";

export function CreateDraft({
  founderId,
  profileRevision,
  disabled = false,
  onRefresh,
}: {
  founderId: string;
  profileRevision: number | null;
  disabled?: boolean;
  onRefresh?: () => void;
}) {
  const router = useRouter();
  const controlId = useId();
  const [statusRefresh, setStatusRefresh] = useState(0);
  const status = useResource(
    "/api/ai/status",
    modelStatusSchema,
    statusRefresh,
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [mode, setMode] = useState("LOCAL_AI"),
    [tone, setTone] = useState("PROFESSIONAL");
  const pending = useRef<{ intent: string; id: string } | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function create() {
    if (!profileRevision || busy || disabled) return;
    const intent = JSON.stringify({ founderId, profileRevision, mode, tone });
    if (pending.current?.intent !== intent)
      pending.current = { intent, id: crypto.randomUUID() };
    setBusy(true);
    setError("");
    const abort = new AbortController();
    controller.current = abort;
    try {
      const response = await fetch("/api/drafts", {
        method: "POST",
        signal: abort.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: pending.current!.id,
          founderId,
          expectedProfileRevision: profileRevision,
          mode,
          tone,
        }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(body.error || "Could not create a draft. Try again.");
      const result = draftResponseSchema.parse(body);
      router.push(`/drafts/${result.draft.id}`);
    } catch (error) {
      setError(
        abort.signal.aborted
          ? "Request cancelled. A draft that already finished remains in Saved drafts; retrying this request will reuse it."
          : error instanceof Error
            ? error.message
            : "Could not create a draft. Try again.",
      );
      setBusy(false);
    } finally {
      controller.current = null;
    }
  }
  return (
    <section className="draft-create" aria-busy={busy}>
      <h3>A considered first email</h3>
      <p>
        Highlight supported facts, then review the wording in your own voice.
        Creating another draft preserves earlier versions.
      </p>
      <div className="draft-create-options">
        <label htmlFor={`${controlId}-generator`}>
          Generator
          <select
            id={`${controlId}-generator`}
            value={mode}
            disabled={busy}
            onChange={(event) => {
              setMode(event.target.value);
              setError("");
            }}
          >
            <option value="LOCAL_AI">Local AI · Qwen3</option>
            <option value="EVIDENCE">Evidence-based · no model</option>
          </select>
        </label>
        <label htmlFor={`${controlId}-tone`}>
          Tone
          <select
            id={`${controlId}-tone`}
            value={tone}
            disabled={busy}
            onChange={(event) => setTone(event.target.value)}
          >
            <option value="PROFESSIONAL">Professional</option>
            <option value="WARM">Warm</option>
          </select>
        </label>
      </div>
      {mode === "LOCAL_AI" && (
        <div className="draft-model-status">
          <p role="status">
            {status.loading
              ? "Checking the local AI model…"
              : status.error
                ? "Could not check the local model. Check that the app is running."
                : status.data?.message}
            {!status.loading &&
              (!status.data?.available || status.data?.busy) &&
              " You can also select evidence-based drafting above."}
          </p>
          {!status.loading &&
            (!status.data?.available || status.data?.busy) && (
              <button
                type="button"
                className="draft-text-button"
                disabled={busy}
                onClick={() => setStatusRefresh((value) => value + 1)}
              >
                Check model again
              </button>
            )}
        </div>
      )}
      <button
        type="button"
        className="match-primary"
        disabled={
          busy ||
          disabled ||
          !profileRevision ||
          (mode === "LOCAL_AI" && status.data?.busy)
        }
        onClick={() => void create()}
      >
        {busy ? "Preparing your draft…" : "Create a draft →"}
      </button>
      {busy && (
        <button
          type="button"
          className="draft-text-button"
          onClick={() => controller.current?.abort()}
        >
          Cancel request
        </button>
      )}
      {!profileRevision && (
        <p>
          <a href="/profile">Save your background</a> to create a personalised
          draft.
        </p>
      )}
      {disabled && profileRevision && (
        <p>Save your current edits before creating another draft.</p>
      )}
      {error && (
        <div className="draft-error" role="alert">
          {error}
          {onRefresh && (
            <button
              type="button"
              className="draft-text-button"
              onClick={() => {
                pending.current = null;
                onRefresh();
                setError("");
              }}
            >
              Refresh saved context
            </button>
          )}
        </div>
      )}
      <p className="draft-create-note" role="status">
        {busy
          ? "The first local AI draft may take longer while the model loads. Nothing is being sent."
          : "Drafts stay on this computer. No email is sent."}
      </p>
    </section>
  );
}
export const contextMessages: Record<SavedDraft["contextStatus"], string> = {
  CURRENT: "The saved background and source evidence still match this draft.",
  PROFILE_CHANGED:
    "Your background has changed since this draft was created. Review this saved version or create a new draft from your current background.",
  EVIDENCE_CHANGED:
    "The source evidence or matching rules have changed. This draft preserves the original facts; review them or create a new draft.",
  FOUNDER_UNAVAILABLE:
    "This founder now needs source review or is unavailable. This saved draft is preserved; new generation is unavailable until the record is reviewed.",
  PROFILE_MISSING:
    "A current background is unavailable. This draft preserves the background used when it was created.",
};
