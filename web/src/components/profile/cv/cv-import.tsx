"use client";

import { useEffect, useRef, useState } from "react";
import { cvResultSchema, type CvFact, type CvResult } from "@/lib/cv/schema";
import { MAX_CV_BYTES } from "@/lib/cv/limits";
import type { Draft } from "../draft";
import { defaultCvSelection, mergeCvFacts, selectedByDefault } from "./merge";

const labels: Record<CvFact["field"], string> = {
  name: "Name",
  email: "Email",
  headline: "Headline",
  location: "Location",
  bio: "Summary",
  skills: "Skill",
  interests: "Interest",
  education: "Education",
  experience: "Experience",
  projects: "Project",
};
const fieldLabels: Record<string, string> = {
  institution: "Institution",
  degree: "Degree",
  fieldOfStudy: "Field of study",
  company: "Company",
  title: "Role",
  description: "Description",
  name: "Project name",
  url: "Project URL",
};
const categories = [
  "All",
  "Personal details",
  "Skills",
  "Education",
  "Experience",
  "Projects",
  "Interests",
] as const;
type Category = (typeof categories)[number];
const categoryFor = (field: CvFact["field"]): Category =>
  field === "skills"
    ? "Skills"
    : field === "education"
      ? "Education"
      : field === "experience"
        ? "Experience"
        : field === "projects"
          ? "Projects"
          : field === "interests"
            ? "Interests"
            : "Personal details";
export function CvImport({
  draft,
  disabled,
  onApply,
  onBusy,
}: {
  draft: Draft;
  disabled: boolean;
  onApply: (draft: Draft) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<CvResult | null>(null);
  const [facts, setFacts] = useState<CvFact[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reviewed, setReviewed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);
  const [category, setCategory] = useState<Category>("All");
  const input = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  const currentDraft = useRef(draft);
  useEffect(() => {
    currentDraft.current = draft;
  }, [draft]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!result && !busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [result, busy]);
  const active = facts.filter((fact) => selected.has(fact.id));
  const visibleFacts = facts.filter(
    (fact) => category === "All" || categoryFor(fact.field) === category,
  );
  const merge = mergeCvFacts(draft, active);
  async function extract(next: File) {
    if (busy || disabled) return;
    setError("");
    setNotice("");
    setReviewed(false);
    setCategory("All");
    if (
      !/\.(pdf|docx)$/i.test(next.name) ||
      !next.size ||
      next.size > MAX_CV_BYTES
    ) {
      setError("Choose a nonempty PDF or DOCX CV up to 5 MB.");
      return;
    }
    setFile(next);
    setResult(null);
    setFacts([]);
    setSelected(new Set());
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    onBusy(true);
    const timeout = setTimeout(() => abort.abort("timeout"), 150_000);
    try {
      const body = new FormData();
      body.append("cv", next);
      const response = await fetch("/api/profile/import", {
        method: "POST",
        body,
        signal: abort.signal,
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "CV import failed. Please try again.");
      const parsed = cvResultSchema.parse(data.result);
      setResult(parsed);
      setFacts(parsed.facts);
      setSelected(defaultCvSelection(currentDraft.current, parsed.facts));
    } catch (cause) {
      setError(
        abort.signal.aborted
          ? abort.signal.reason === "timeout"
            ? "The import took too long. Try a shorter CV or check the local AI server."
            : "Import cancelled. Your background has not changed."
          : cause instanceof Error
            ? cause.message
            : "Could not import this CV. Try again.",
      );
    } finally {
      clearTimeout(timeout);
      setBusy(false);
      onBusy(false);
      controller.current = null;
    }
  }
  function update(fact: CvFact, key: string, value: string) {
    setReviewed(false);
    setFacts((items) =>
      items.map((item) =>
        item.id !== fact.id
          ? item
          : ({
              ...item,
              value:
                typeof item.value === "string"
                  ? value
                  : { ...item.value, [key]: value },
            } as CvFact),
      ),
    );
  }
  function discard() {
    setResult(null);
    setFacts([]);
    setSelected(new Set());
    setFile(null);
    setReviewed(false);
    setError("");
    setNotice("");
    if (input.current) input.current.value = "";
  }
  return (
    <section
      className="cv-import"
      aria-labelledby="cv-heading"
      aria-busy={busy}
    >
      <div className="cv-topline">
        <div>
          <p className="eyebrow">LESS TYPING. MORE CONTEXT.</p>
          <h2 id="cv-heading">
            Start with your CV<span>.</span>
          </h2>
          <p>Extract your background, check the evidence, and make it yours.</p>
        </div>
        <span className="cv-local-badge">✳ Local AI · no paid API</span>
      </div>
      {!result && (
        <>
          <div
            className={`cv-dropzone ${dragging ? "is-dragging" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              if (!disabled && !busy) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (busy || disabled) return;
              if (event.dataTransfer.files.length !== 1) {
                setError("Drop exactly one CV file.");
                return;
              }
              void extract(event.dataTransfer.files[0]);
            }}
          >
            <div className="cv-file-icon" aria-hidden="true">
              ↥
            </div>
            <div>
              <strong>
                {busy ? "Reading your CV with local AI…" : "Drop your CV here"}
              </strong>
              <p>
                {busy
                  ? "This can take up to two minutes. Keep this page open."
                  : "PDF or DOCX · up to 5 MB · text-based documents"}
              </p>
              {file && (
                <span className="cv-file-name">
                  {file.name} · {(file.size / 1024).toFixed(0)} KB
                </span>
              )}
            </div>
            <input
              ref={input}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="cv-file-input"
              aria-label="Choose CV file"
              disabled={disabled || busy}
              onChange={(event) => {
                const next = event.target.files?.[0];
                if (next) void extract(next);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              className="profile-primary"
              disabled={disabled || busy}
              onClick={() => input.current?.click()}
            >
              Choose CV <span aria-hidden="true">↗</span>
            </button>
            {busy && (
              <button
                type="button"
                className="add-row"
                onClick={() => controller.current?.abort()}
              >
                Cancel import
              </button>
            )}
          </div>
          {error && (
            <p className="cv-error" role="alert">
              {error}
            </p>
          )}
          {!busy && error && file && (
            <button
              type="button"
              className="add-row"
              disabled={disabled}
              onClick={() => void extract(file)}
            >
              Retry extraction
            </button>
          )}
        </>
      )}
      {notice && (
        <p className="cv-success" role="status">
          {notice}
        </p>
      )}
      {result && (
        <div className="cv-review">
          <div className="cv-review-heading">
            <div>
              <p className="eyebrow">REVIEW BEFORE APPLYING</p>
              <h3>{facts.length} evidence-backed suggestions</h3>
              <p>
                {result.fileName} · {result.document.format}
                {result.document.pages
                  ? ` · ${result.document.pages} page(s)`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              className="add-row"
              disabled={disabled}
              onClick={discard}
            >
              Discard import
            </button>
          </div>
          <p className="cv-review-note">
            AI can miss or misread information. Check each selected detail
            against its excerpt. Differing personal details and skill
            qualifications start unchecked. Suggestions beyond remaining list
            capacity also start unchecked. Selecting replacements is explicit.
            Lists are merged, with existing descriptions preserved.
          </p>
          {result.warnings.map((warning) => (
            <p key={warning} className="cv-warning" role="status">
              {warning}
            </p>
          ))}
          <div
            className="cv-categories"
            role="group"
            aria-label="Filter CV suggestions by category"
          >
            {categories.map((item) => {
              const count = facts.filter(
                (fact) => item === "All" || categoryFor(fact.field) === item,
              ).length;
              return (
                <button
                  type="button"
                  key={item}
                  aria-pressed={category === item}
                  disabled={disabled || count === 0}
                  onClick={() => setCategory(item)}
                >
                  {item} <span>{count}</span>
                </button>
              );
            })}
          </div>
          <p className="cv-filter-note">
            Showing {visibleFacts.length} of {facts.length} suggestions.
            Selection and Apply include every category, including hidden
            suggestions.
          </p>
          <div className="cv-selection-tools">
            <span>{active.length} selected</span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setSelected(defaultCvSelection(draft, facts));
                setReviewed(false);
              }}
            >
              Select safe defaults
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setSelected(new Set());
                setReviewed(false);
              }}
            >
              Deselect all
            </button>
          </div>
          <fieldset disabled={disabled} className="cv-facts">
            <legend className="cv-visually-hidden">
              Extracted details to review
            </legend>
            {visibleFacts.map((fact) => (
              <article
                className={`cv-fact ${selected.has(fact.id) ? "is-selected" : ""}`}
                key={fact.id}
              >
                <label className="cv-fact-select">
                  <input
                    type="checkbox"
                    checked={selected.has(fact.id)}
                    onChange={(event) => {
                      setSelected((current) => {
                        const next = new Set(current);
                        if (event.target.checked) next.add(fact.id);
                        else next.delete(fact.id);
                        return next;
                      });
                      setReviewed(false);
                    }}
                  />
                  <strong>{labels[fact.field]}</strong>
                  {!selectedByDefault(fact, draft) && (
                    <span>Replaces existing detail if selected</span>
                  )}
                </label>
                <div className="cv-fact-values">
                  {Object.entries(
                    typeof fact.value === "string"
                      ? { value: fact.value }
                      : fact.value,
                  ).map(([key, value]) => (
                    <label key={key}>
                      <span>
                        {key === "value"
                          ? labels[fact.field]
                          : (fieldLabels[key] ?? key)}
                      </span>
                      {key === "description" || fact.field === "bio" ? (
                        <textarea
                          rows={3}
                          maxLength={1500 + (fact.field === "bio" ? 500 : 0)}
                          value={value}
                          onChange={(event) =>
                            update(fact, key, event.target.value)
                          }
                        />
                      ) : (
                        <input
                          value={value}
                          maxLength={
                            key === "url"
                              ? 2048
                              : fact.field === "email"
                                ? 254
                                : 160
                          }
                          onChange={(event) =>
                            update(fact, key, event.target.value)
                          }
                        />
                      )}
                    </label>
                  ))}
                </div>
                <details className="cv-evidence" open>
                  <summary>Evidence · {fact.source.label}</summary>
                  <blockquote>{fact.source.quote}</blockquote>
                  {fact.source.note && (
                    <p className="cv-qualifier">
                      CV footnote: {fact.source.note}
                    </p>
                  )}
                </details>
              </article>
            ))}
          </fieldset>
          <details className="cv-source">
            <summary>Inspect all extracted CV text</summary>
            {result.document.blocks.map((block) => (
              <div key={block.id}>
                <strong>{block.label}</strong>
                <pre>{block.text}</pre>
              </div>
            ))}
          </details>
          {merge.warnings.map((warning) => (
            <p className="cv-warning" key={warning}>
              {warning}
            </p>
          ))}
          {merge.errors.length > 0 && (
            <div className="cv-error" role="alert">
              {merge.errors.map((message) => (
                <p key={message}>{message}</p>
              ))}
            </div>
          )}
          <div className="cv-apply">
            <label>
              <input
                type="checkbox"
                checked={reviewed}
                disabled={disabled}
                onChange={(event) => setReviewed(event.target.checked)}
              />
              <span>
                I reviewed the selected details against my CV, including any
                edits I made.
              </span>
            </label>
            <div>
              <p>
                {merge.changed
                  ? `${merge.changed} selected suggestion(s) will update the form. Save background afterwards.`
                  : "Select a new detail or edit a suggestion to update your form."}
              </p>
              <button
                type="button"
                className="profile-primary"
                disabled={
                  disabled ||
                  !reviewed ||
                  !active.length ||
                  !merge.changed ||
                  merge.errors.length > 0
                }
                onClick={() => {
                  onApply(merge.draft);
                  discard();
                  setNotice(
                    "CV details applied to your form. Check your background and preferences below, then choose Save background.",
                  );
                }}
              >
                Apply selected details <span aria-hidden="true">↓</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <p className="cv-privacy">
        Your CV is processed on this computer with {result?.model || "Qwen"}.
        The file and extraction preview stay in memory and are cleared on
        refresh. Only details you apply enter the form’s existing tab recovery;
        saving is explicit. Scanned PDFs need OCR first.
      </p>
      {disabled && (
        <p className="cv-warning">
          Finish background recovery or reload a conflicting saved version
          before importing.
        </p>
      )}
    </section>
  );
}
