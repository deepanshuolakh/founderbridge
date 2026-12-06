"use client";
import { useRef, useState } from "react";
import {
  sendingStatusSchema,
  attemptResponseSchema,
  type SendAttempt,
} from "@/lib/outreach/schema";
import { useResource } from "../matching/use-resource";
import { attemptMessage, statusLabels } from "./shared";

export function SendTest({
  draftId,
  revision,
  disabled,
  current,
  onBusy,
}: {
  draftId: string;
  revision: number;
  disabled: boolean;
  current: boolean;
  onBusy: (busy: boolean) => void;
}) {
  const [refresh, setRefresh] = useState(0),
    [reviewedRecipient, setReviewedRecipient] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState<SendAttempt | null>(null);
  const setup = useResource(
    "/api/sending/status",
    sendingStatusSchema,
    refresh,
  );
  const reviewed = Boolean(
    setup.data?.configured &&
      setup.data.recipient &&
      reviewedRecipient === setup.data.recipient,
  );
  const request = useRef<string | null>(null);
  async function send() {
    if (
      !reviewed ||
      busy ||
      disabled ||
      !current ||
      !setup.data?.recipient ||
      !setup.data.configured
    )
      return;
    setBusy(true);
    onBusy(true);
    setError("");
    request.current ??= crypto.randomUUID();
    try {
      const response = await fetch(`/api/drafts/${draftId}/send-test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: request.current,
          expectedDraftRevision: revision,
          expectedRecipient: setup.data.recipient,
          reviewed: true,
        }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new Error(
          body.error ||
            "The result could not be confirmed. Check the tracker before trying again.",
        );
      setAttempt(attemptResponseSchema.parse(body).attempt);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Check the tracker and inbox before retrying.",
      );
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }
  return (
    <section className="self-test-card" aria-busy={busy}>
      <p className="eyebrow">A SAFE FIRST SEND</p>
      <h2>Try it in your own inbox</h2>
      <p>
        This sends saved revision {revision} to your configured Gmail inbox. The
        intended founder is never a recipient.
      </p>
      {setup.loading ? (
        <p role="status">Checking your test inbox…</p>
      ) : setup.error ? (
        <p className="draft-error" role="alert">
          Could not check email setup. Try again.
        </p>
      ) : (
        <>
          {setup.data?.recipient && (
            <p className="test-recipient">
              To: <strong>{setup.data.recipient}</strong> · From the same
              address
            </p>
          )}
          <p>{setup.data?.message}</p>
        </>
      )}
      <button
        type="button"
        className="draft-text-button"
        disabled={busy || setup.loading}
        onClick={() => {
          setReviewedRecipient(null);
          setRefresh((v) => v + 1);
        }}
      >
        Check email setup again
      </button>
      {!current && (
        <p className="draft-error">
          Create a current draft before sending; its background or evidence has
          changed.
        </p>
      )}
      {disabled && (
        <p className="draft-field-hint">
          Save or resolve your current edits before testing this email.
        </p>
      )}
      <label className="test-review">
        <input
          type="checkbox"
          checked={reviewed}
          disabled={
            busy || disabled || !current || !setup.data?.configured
          }
          onChange={(e) =>
            setReviewedRecipient(
              e.target.checked ? setup.data?.recipient ?? null : null,
            )
          }
        />
        I reviewed the saved email and the test inbox above.
      </label>
      {attempt ? (
        <div
          className={`test-result test-${attempt.status.toLowerCase()}`}
          role="status"
        >
          <strong>{statusLabels[attempt.status]}</strong>
          <p>{attemptMessage(attempt)}</p>
          <a href={`/outreach/${attempt.id}`}>
            Review test record and add an outcome →
          </a>
          {attempt.status === "FAILED" && (
            <button
              type="button"
              className="draft-text-button"
              onClick={() => {
                setAttempt(null);
                request.current = null;
                setReviewedRecipient(null);
              }}
            >
              Prepare a new test after fixing setup
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          className="match-primary"
          disabled={
            busy || disabled || !current || !reviewed || !setup.data?.configured
          }
          onClick={() => void send()}
        >
          {busy
            ? "Sending only to you…"
            : error
              ? "Check / retry this test request"
              : "Send test to myself →"}
        </button>
      )}
      {error && (
        <p className="draft-error" role="alert">
          {error}{" "}
          <a href={`/outreach?draftId=${draftId}`}>Check test history</a>
        </p>
      )}
      <a className="test-history-link" href={`/outreach?draftId=${draftId}`}>
        View this draft’s test history ↗
      </a>
    </section>
  );
}
