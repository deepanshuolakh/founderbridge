"use client";

import { useEffect, useRef, useState } from "react";
import {
  profileDtoSchema,
  profileErrors,
  profileSchema,
  type ProfileDto,
} from "@/lib/profile/schema";
import { sectors } from "@/lib/startups/taxonomy";
import { Icon } from "../icon";
import { CvImport } from "./cv/cv-import";

import { empty, payload, split, toDraft, type Draft } from "./draft";
import { Field, Section } from "./form-controls";
import {
  clearRecovery,
  readRecovery,
  writeRecovery,
  type Recovery,
} from "./recovery";
import { profileFieldLabel, profileGuidance } from "./guidance";

async function fetchStoredProfile(signal?: AbortSignal) {
  const response = await fetch("/api/profile", { cache: "no-store", signal });
  const body = await response.json();
  if (!response.ok)
    throw new Error(body.error || "Could not load your profile.");
  return body.profile === null ? null : profileDtoSchema.parse(body.profile);
}

export function ProfileForm() {
  const [draft, setDraft] = useState<Draft>(empty);
  const [baseline, setBaseline] = useState(JSON.stringify(empty));
  const [saved, setSaved] = useState<ProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [recovery, setRecovery] = useState<Recovery | null>(null);
  const [recoveryUnavailable, setRecoveryUnavailable] = useState(false);
  const [baseRevision, setBaseRevision] = useState<number | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const dirty = JSON.stringify(draft) !== baseline;

  const needsReload = conflict || baseRevision !== (saved?.revision ?? null);
  const guidance = profileGuidance(draft);

  function forgetDraft() {
    try {
      clearRecovery(window.sessionStorage);
      setRecoveryUnavailable(false);
    } catch {
      setRecoveryUnavailable(true);
    }
    setRecovery(null);
  }
  function offerRecovery(profile: ProfileDto | null) {
    try {
      const candidate = readRecovery(window.sessionStorage);
      if (!candidate) return;
      // A save may have succeeded even if its response never reached the tab.
      const parsed = profileSchema.safeParse(payload(candidate.draft));
      if (
        profile &&
        parsed.success &&
        JSON.stringify(parsed.data) === JSON.stringify(profile.data)
      )
        forgetDraft();
      else setRecovery(candidate);
    } catch {
      setRecoveryUnavailable(true);
    }
  }
  function applyProfile(profile: ProfileDto | null) {
    const next = profile ? toDraft(profile.data) : empty;
    setDraft(next);
    setBaseline(JSON.stringify(next));
    setSaved(profile);
    setBaseRevision(profile?.revision ?? null);
    setErrors({});
    setSaveFailed(false);
    setConflict(false);
  }
  async function load(discardDraft = false) {
    try {
      const profile = await fetchStoredProfile();
      applyProfile(profile);
      if (discardDraft) forgetDraft();
      else offerRecovery(profile);
      setLoadError("");
      setMessage(profile ? "Your saved background is ready to edit." : "");
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not load your profile.",
      );
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    fetchStoredProfile(controller.signal)
      .then((profile) => {
        if (!controller.signal.aborted) {
          applyProfile(profile);
          offerRecovery(profile);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Could not load your profile.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
    // Initial fetch only; all values used here are supplied by the response.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function edit<K extends keyof Draft>(key: K, value: Draft[K]) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    try {
      if (JSON.stringify(next) === baseline)
        clearRecovery(window.sessionStorage);
      else writeRecovery(window.sessionStorage, next, baseRevision);
      setRecoveryUnavailable(false);
    } catch {
      setRecoveryUnavailable(true);
    }
    setMessage("");
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([path]) => path !== key && !path.startsWith(`${key}.`),
        ),
      ),
    );
  }
  function applyImportedDraft(next: Draft) {
    if (saving || importBusy || recovery || needsReload) return;
    setDraft(next);
    setErrors({});
    setSaveFailed(false);
    setMessage(
      "Imported details are ready to review. Choose Save background when you are happy with them.",
    );
    try {
      if (JSON.stringify(next) === baseline)
        clearRecovery(window.sessionStorage);
      else writeRecovery(window.sessionStorage, next, baseRevision);
      setRecoveryUnavailable(false);
    } catch {
      setRecoveryUnavailable(true);
    }
    requestAnimationFrame(() =>
      document.getElementById("profile-name")?.focus(),
    );
  }
  function focusError(fields: Record<string, string>) {
    requestAnimationFrame(() => {
      const field = form.current?.elements.namedItem(Object.keys(fields)[0]);
      if (field instanceof HTMLElement) field.focus();
      else form.current?.querySelector<HTMLElement>(".profile-errors")?.focus();
    });
  }
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (saving || importBusy || recovery || needsReload) return;
    const parsed = profileSchema.safeParse(payload(draft));
    if (!parsed.success) {
      const fields = profileErrors(parsed.error.issues);
      setErrors(fields);
      setSaveFailed(true);
      setMessage("Please correct the highlighted fields.");
      focusError(fields);
      return;
    }
    setSaveFailed(false);
    setSaving(true);
    setMessage("");
    setErrors({});
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          expectedRevision: baseRevision,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 409) setConflict(true);
        if (body.fields) {
          setErrors(body.fields);
          focusError(body.fields);
        }
        throw new Error(
          body.error ||
            "Could not save your profile. Your edits are still here.",
        );
      }
      applyProfile(profileDtoSchema.parse(body.profile));
      forgetDraft();
      setMessage(
        "Profile saved. Your founder matches will use this background.",
      );
    } catch (error) {
      setSaveFailed(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save. Your edits are still here; please try again.",
      );
    } finally {
      setSaving(false);
    }
  }
  const field = (
    key:
      | "name"
      | "email"
      | "headline"
      | "location"
      | "bio"
      | "targetRole"
      | "skills"
      | "interests"
      | "preferredLocations",
    label: string,
    maxLength: number,
    options: {
      multiline?: boolean;
      hint?: string;
      required?: boolean;
      type?: string;
    } = {},
  ) => (
    <Field
      key={key}
      name={key}
      label={label}
      value={draft[key]}
      onChange={(value) => edit(key, value)}
      errors={errors}
      maxLength={maxLength}
      {...options}
    />
  );

  return (
    <>
      <div className="profile-intro">
        <div>
          <p className="eyebrow">THE PERSON BEHIND THE INTRODUCTION</p>
          <h1>
            Your story starts here<span>.</span>
          </h1>
          <p>
            Add the real skills, experiences and interests that make your
            background yours. You can change any of it later.
          </p>
        </div>
        <span className="profile-step">
          STEP 01 <span>/</span> YOUR BACKGROUND
        </span>
      </div>
      {!loading && !loadError && (
        <CvImport
          draft={draft}
          disabled={saving || needsReload || recovery !== null}
          onApply={applyImportedDraft}
          onBusy={setImportBusy}
        />
      )}
      {loading ? (
        <div className="profile-state" role="status">
          Loading your saved background…
        </div>
      ) : loadError ? (
        <div className="profile-state" role="alert">
          <h2>We couldn’t load your background</h2>
          <p>{loadError}</p>
          <button
            type="button"
            className="profile-primary"
            onClick={() => {
              setLoading(true);
              void load();
            }}
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="profile-layout">
          <form
            ref={form}
            onSubmit={save}
            noValidate
            className="background-form"
          >
            {recovery && (
              <div className="profile-recovery" role="status">
                <strong>Unsaved background found in this tab</strong>
                <p>
                  From {new Date(recovery.updatedAt).toLocaleString()}. Restore
                  it to keep editing, or use your saved background.
                </p>
                <div>
                  <button
                    type="button"
                    className="profile-primary"
                    onClick={() => {
                      setDraft(recovery.draft);
                      setBaseRevision(recovery.baseRevision);
                      setRecovery(null);
                      setMessage(
                        "Draft restored. Review it and save when ready.",
                      );
                    }}
                  >
                    Restore unsaved draft
                  </button>
                  <button
                    type="button"
                    className="add-row"
                    onClick={forgetDraft}
                  >
                    Discard draft
                  </button>
                </div>
              </div>
            )}
            <fieldset disabled={saving || importBusy || recovery !== null}>
              <legend className="sr-only">Your background</legend>
              <Section
                number="01"
                title="A little about you"
                description="Start with the essentials. Fields marked * are required."
              >
                <div className="profile-fields">
                  {field("name", "Full name", 100, { required: true })}
                  {field("email", "Your email", 254, {
                    type: "email",
                    hint: "Optional. No emails are sent from this screen.",
                  })}
                  {field("headline", "Short headline", 160, {
                    hint: "For example: Full-stack developer building useful tools",
                  })}
                  {field("location", "Current city", 100)}
                  {field("bio", "Your introduction", 2000, {
                    multiline: true,
                    hint: "What are you building, learning or looking to contribute?",
                  })}
                </div>
              </Section>
              <Section
                number="02"
                title="Skills & curiosity"
                description="Specific skills and interests give future matches useful context."
              >
                <div className="profile-fields">
                  {field("skills", "Skills", 1850, {
                    required: true,
                    hint: "Separate with commas, e.g. TypeScript, React, Python. Up to 30.",
                  })}
                  {field("interests", "Topics you care about", 1650, {
                    hint: "Separate with commas, e.g. developer tools, climate tech. Up to 20.",
                  })}
                </div>
              </Section>
              <Section
                number="03"
                id="profile-education"
                title="Education"
                description="Optional. Include institutions you attended and what you studied."
              >
                {draft.education.length === 0 && (
                  <p className="empty-section">No education added yet.</p>
                )}
                {draft.education.map((row, index) => (
                  <div className="profile-row" key={row._key}>
                    <div className="row-heading">
                      <h3>Education {index + 1}</h3>
                      <button
                        type="button"
                        className="remove-row"
                        aria-label={`Remove education ${index + 1}`}
                        onClick={() =>
                          edit(
                            "education",
                            draft.education.filter((_, i) => i !== index),
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                    <div className="profile-fields">
                      {(
                        [
                          ["institution", "Institution", true],
                          ["degree", "Degree or qualification", false],
                          ["fieldOfStudy", "Field of study", false],
                        ] as const
                      ).map(([key, label, required]) => (
                        <Field
                          key={key}
                          name={`education.${index}.${key}`}
                          label={label}
                          required={required}
                          maxLength={160}
                          value={row[key]}
                          errors={errors}
                          onChange={(value) =>
                            edit(
                              "education",
                              draft.education.map((item, i) =>
                                i === index ? { ...item, [key]: value } : item,
                              ),
                            )
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}
                <button
                  className="add-row"
                  type="button"
                  disabled={draft.education.length >= 10}
                  onClick={() =>
                    edit("education", [
                      ...draft.education,
                      {
                        _key: crypto.randomUUID(),
                        institution: "",
                        degree: "",
                        fieldOfStudy: "",
                      },
                    ])
                  }
                >
                  + Add education
                </button>
              </Section>
              <Section
                number="04"
                title="Experience"
                description="Internships, jobs and volunteering all count. Keep it factual."
              >
                {draft.experience.length === 0 && (
                  <p className="empty-section">No experience added yet.</p>
                )}
                {draft.experience.map((row, index) => (
                  <div className="profile-row" key={row._key}>
                    <div className="row-heading">
                      <h3>Experience {index + 1}</h3>
                      <button
                        type="button"
                        className="remove-row"
                        aria-label={`Remove experience ${index + 1}`}
                        onClick={() =>
                          edit(
                            "experience",
                            draft.experience.filter((_, i) => i !== index),
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                    <div className="profile-fields">
                      {(
                        [
                          [
                            "company",
                            "Company or organisation",
                            160,
                            false,
                            true,
                          ],
                          ["title", "Your role", 160, false, true],
                          [
                            "description",
                            "What you worked on",
                            1500,
                            true,
                            false,
                          ],
                        ] as const
                      ).map(([key, label, maxLength, multiline, required]) => (
                        <Field
                          key={key}
                          name={`experience.${index}.${key}`}
                          label={label}
                          value={row[key]}
                          maxLength={maxLength}
                          multiline={multiline}
                          required={required}
                          errors={errors}
                          onChange={(value) =>
                            edit(
                              "experience",
                              draft.experience.map((item, i) =>
                                i === index ? { ...item, [key]: value } : item,
                              ),
                            )
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}
                <button
                  className="add-row"
                  type="button"
                  disabled={draft.experience.length >= 10}
                  onClick={() =>
                    edit("experience", [
                      ...draft.experience,
                      {
                        _key: crypto.randomUUID(),
                        company: "",
                        title: "",
                        description: "",
                      },
                    ])
                  }
                >
                  + Add experience
                </button>
              </Section>
              <Section
                number="05"
                id="profile-projects"
                title="Things you’ve built"
                description="Optional. Share projects, experiments or open-source contributions."
              >
                {draft.projects.length === 0 && (
                  <p className="empty-section">No projects added yet.</p>
                )}
                {draft.projects.map((row, index) => (
                  <div className="profile-row" key={row._key}>
                    <div className="row-heading">
                      <h3>Project {index + 1}</h3>
                      <button
                        type="button"
                        className="remove-row"
                        aria-label={`Remove project ${index + 1}`}
                        onClick={() =>
                          edit(
                            "projects",
                            draft.projects.filter((_, i) => i !== index),
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                    <div className="profile-fields">
                      {(
                        [
                          ["name", "Project name", 160, false, true],
                          ["url", "Project link", 2048, false, false],
                          [
                            "description",
                            "What you built and your contribution",
                            1500,
                            true,
                            false,
                          ],
                        ] as const
                      ).map(([key, label, maxLength, multiline, required]) => (
                        <Field
                          key={key}
                          name={`projects.${index}.${key}`}
                          label={label}
                          value={row[key]}
                          maxLength={maxLength}
                          multiline={multiline}
                          required={required}
                          errors={errors}
                          onChange={(value) =>
                            edit(
                              "projects",
                              draft.projects.map((item, i) =>
                                i === index ? { ...item, [key]: value } : item,
                              ),
                            )
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}
                <button
                  className="add-row"
                  type="button"
                  disabled={draft.projects.length >= 10}
                  onClick={() =>
                    edit("projects", [
                      ...draft.projects,
                      {
                        _key: crypto.randomUUID(),
                        name: "",
                        description: "",
                        url: "",
                      },
                    ])
                  }
                >
                  + Add project
                </button>
              </Section>
              <Section
                number="06"
                title="Where you want to go"
                description="Your preferences help explain which founders and companies are relevant."
              >
                <div className="profile-fields">
                  {field("targetRole", "Role you’re looking for", 120, {
                    required: true,
                    hint: "For example: Full-stack engineering intern",
                  })}
                  <div className="profile-field">
                    <label htmlFor="profile-workMode">Work preference</label>
                    <select
                      name="workMode"
                      id="profile-workMode"
                      value={draft.workMode}
                      onChange={(event) =>
                        edit(
                          "workMode",
                          event.target.value as Draft["workMode"],
                        )
                      }
                    >
                      <option value="ANY">Open to any arrangement</option>
                      <option value="REMOTE">Remote</option>
                      <option value="HYBRID">Hybrid</option>
                      <option value="ONSITE">On-site</option>
                    </select>
                  </div>
                  {field("preferredLocations", "Preferred cities", 1550, {
                    hint: "Optional. Separate cities with commas. Up to 15.",
                  })}
                </div>
                <fieldset className="sector-options">
                  <legend>
                    Sectors you’re interested in <span>(optional)</span>
                  </legend>
                  <p>
                    Leave these open if you’re exploring. Select any that
                    interest you.
                  </p>
                  <div className="sector-checkboxes">
                    {sectors.map((sector) => (
                      <label key={sector}>
                        <input
                          type="checkbox"
                          checked={draft.preferredSectors.includes(sector)}
                          onChange={(event) =>
                            edit(
                              "preferredSectors",
                              event.target.checked
                                ? [...draft.preferredSectors, sector]
                                : draft.preferredSectors.filter(
                                    (item) => item !== sector,
                                  ),
                            )
                          }
                        />
                        <span>{sector}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </Section>
            </fieldset>
            <div className="profile-save-bar">
              <div>
                <strong>
                  {saving
                    ? "Saving your background…"
                    : dirty
                      ? "You have unsaved changes"
                      : saved
                        ? "All changes saved"
                        : "Ready when you are"}
                </strong>
                <span>
                  {saved
                    ? `Saved ${new Date(saved.updatedAt).toLocaleString()}`
                    : "Your profile is saved only when you choose to save."}
                </span>
              </div>
              <button
                className="profile-primary"
                type="submit"
                disabled={
                  saving ||
                  importBusy ||
                  needsReload ||
                  recovery !== null ||
                  (!dirty && saved !== null)
                }
              >
                {saving ? "Saving…" : "Save background"}
                <Icon name="arrow" size={16} />
              </button>
            </div>
            {saved && !dirty && !recovery && (
              <p className="profile-message">
                <a href="/matches" className="profile-primary">
                  Find founder matches →
                </a>
              </p>
            )}
            {message && (
              <div
                className={`profile-message ${saveFailed || conflict || Object.keys(errors).length ? "has-error" : ""}`}
                role="status"
              >
                {message}
              </div>
            )}
            {Object.keys(errors).length > 0 && (
              <div className="profile-errors" tabIndex={-1} role="alert">
                <strong>Check these fields:</strong>
                <ul>
                  {Object.entries(errors).map(([key, error]) => (
                    <li key={key}>
                      <a
                        href={`#profile-${key}`}
                        onClick={(event) => {
                          event.preventDefault();
                          document.getElementById(`profile-${key}`)?.focus();
                        }}
                      >
                        {profileFieldLabel(key)}: {error}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {recoveryUnavailable && (
              <p className="profile-message has-error" role="status">
                Browser draft recovery is unavailable. Your current edits are
                still here; save them before leaving this page.
              </p>
            )}
            {needsReload && (
              <p className="profile-message has-error">
                A newer version of this background is already saved. Copy any
                edits you want to keep, then load the latest version.
              </p>
            )}
            {needsReload && (
              <button
                type="button"
                className="add-row"
                onClick={() => {
                  setLoading(true);
                  void load(true);
                }}
              >
                Load latest saved version (replaces your edits)
              </button>
            )}
          </form>
          <aside
            className="profile-preview"
            aria-label="Live background preview"
          >
            <div className="preview-person" aria-hidden="true">
              {draft.name.trim().charAt(0).toUpperCase() || "✳"}
            </div>
            <p className="eyebrow">YOUR BACKGROUND, AT A GLANCE</p>
            <h2>{draft.name.trim() || "A little context goes a long way."}</h2>
            <p className="preview-headline">
              {draft.headline ||
                "Your skills. Your experience. Your next chapter."}
            </p>
            {draft.location && (
              <p className="preview-location">{draft.location}</p>
            )}
            <div className="preview-divider" />
            <h3>Looking for</h3>
            <p>{draft.targetRole || "Add the role you’d love to take on."}</p>
            <h3>Skills you bring</h3>
            <div className="profile-tags">
              {split(draft.skills).length ? (
                split(draft.skills)
                  .slice(0, 12)
                  .map((skill, i) => <span key={`${i}-${skill}`}>{skill}</span>)
              ) : (
                <p>Your skills will appear here as you type.</p>
              )}
            </div>
            {draft.education.some((item) => item.institution) && (
              <>
                <h3>Education</h3>
                <p>
                  {draft.education
                    .map((item) => item.institution)
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </>
            )}
            {draft.experience.some((item) => item.company) && (
              <>
                <h3>Experience</h3>
                <p>
                  {draft.experience
                    .map((item) => item.company)
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </>
            )}
            {draft.interests && (
              <>
                <h3>What sparks your interest</h3>
                <p>{split(draft.interests).join(" · ")}</p>
              </>
            )}
            <div className="profile-privacy">
              <Icon name="check" size={17} />
              <p>
                Saved profiles stay in this local workspace. Unfinished edits
                are kept in this browser tab for refresh recovery. Nothing is
                emailed.
              </p>
            </div>
            {guidance.length > 0 && (
              <div className="profile-guidance">
                <h3>Useful context to add</h3>
                <ul>
                  {guidance.map((tip) => (
                    <li key={tip.target}>
                      <button
                        type="button"
                        disabled={saving || importBusy || recovery !== null}
                        onClick={() =>
                          document
                            .getElementById(`profile-${tip.target}`)
                            ?.focus()
                        }
                      >
                        {tip.text}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="preview-next">
              Founder matches use your saved background. Save your changes, then
              explore real founders and their evidence.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
