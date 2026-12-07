# Step 6: local AI drafting and editing

Step 7 now adds a separate self-only test send and outreach tracker; see outreach.md for current setup and delivery-verification status. The Step 6 boundaries below describe the drafting module.

The draft workspace is at http://127.0.0.1:3000/drafts. Save a real background, open a founder, choose a generator/tone and select **Create a draft**. Each generation becomes a separate saved draft; creating another version never overwrites previous edits. Sending is not implemented in this step.

## Local model setup

The user explicitly requested installing a local AI model. Installed Ollama 0.32.0 through Homebrew and downloaded `qwen3:4b-instruct` (approximately 2.5 GB, Apache-2.0). The model is stored in the normal Ollama cache outside the repository. No paid API, model SDK or new npm dependency was added. The machine has 18 GB RAM and an Apple M3 Pro; the real smoke test used Metal acceleration.

Official references:

- https://ollama.com/library/qwen3:4b-instruct
- https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507
- https://docs.ollama.com/capabilities/structured-outputs
- https://docs.ollama.com/api/chat

To reproduce on macOS:

```bash
brew install ollama
cd web
npm run ai:serve
```

Keep that terminal running. In another terminal, download the model once:

```bash
cd web
npm run ai:pull
npm run ai:check
```

The app can run in another terminal with `npm run dev` or `npm start` after a build. `ai:serve` binds Ollama to 127.0.0.1:11434 and disables cloud functionality with `OLLAMA_NO_CLOUD=1`. No login-at-startup service was registered. If the model server is stopped, AI generation returns a clear error; the separately labelled evidence-based generator remains available when explicitly selected.

Installed model digest: `0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0`. The real initial model smoke test completed in about 9.1 seconds and produced a 67-word email. A later warm HTTP generation/editing/persistence scenario completed in about 3.2 seconds total. These observations are not latency guarantees or cost-per-1,000 estimates.

## How generation stays grounded

The local model produces a structured plan: opening/subject/closing choices, up to two supported connection categories, whether to highlight skills, and an existing project index. It does not supply unrestricted factual prose. The server validates every selection against the captured profile and matching evidence, then assembles short factual sentences. This is intentionally constrained AI-assisted drafting, not a claim that arbitrary model prose has been fact-checked.

The prompt receives bounded role, skill, project and supported-connection data. User email is excluded. All requests go to the fixed loopback Ollama endpoint, with no tools, streaming disabled, an 8K context, bounded output and a 60-second timeout. Untrusted strings are labelled as data; unsupported categories/projects and malformed outputs are rejected. AI failure does not silently become an AI-labelled template.

Personalisation uses supported institutions, previous organisations and interests. Company fit remains distinct from personal overlap. An exploratory introduction does not invent a shared connection. The generator does not invent graduation, cohorts, overlapping employment, hiring announcements, skill levels or work arrangements. The evidence-only planner ranks all ten supported projects and skills against company topics. The AI planner can select any of those ten projects. When a complete bounded description sentence is available, the renderer includes it verbatim and records it among the used facts; it does not invent or paraphrase achievements. Project names and skills come from the user's self-reported background and remain labelled as such in the evidence panel. User edits remain the user's responsibility to review.

## Saved drafts and context

The additive `saved_email_drafts` migration creates EmailDraft with restricted references to its founder and local profile. SQL constraints enforce supported generators/tones and positive revisions. Existing source records and the normal user profile were not reseeded or replaced.

Each row retains:

- Editable subject/body and the original generated suggestion.
- A snapshot of the profile (excluding email), scored founder record, source evidence, facts actually used, model plan and matching version.
- Original profile revision, generation mode/version, model name/digest and a context fingerprint.
- Independent edit revision and creation/update timestamps.

Model inference runs outside database write transactions. Before saving a new draft, the server re-reads the matching/profile snapshot and compares its fingerprint. Intervening profile or source changes reject the generation rather than saving mixed context.

A request UUID makes retried creation idempotent. Repeating the same request returns the same draft, including subsequent saved edits; reusing the ID for a different intent is rejected. Regeneration uses a new ID and preserves older rows.

Editing uses an expected revision, so another tab cannot silently overwrite a newer draft. No-op saves do not inflate the version. Profile changes, changed evidence and unavailable founders are reported as context warnings while preserving historical text/snapshots. A held founder cannot receive new generation.

The editor includes plain-text preview, copy-current-text feedback, original-suggestion replacement, save/error states and per-tab recovery of unfinished edits. Full-document navigation retains the unsaved-edit warning. The saved-draft list supports founder filtering and pagination. Historical context is shown beside each draft; it never silently updates to current facts.

## Modules and endpoints

- `src/lib/drafts/schema.ts`: strict request, saved-draft and snapshot contracts.
- `plan.ts`, `ollama.ts`, `generate.ts`: validated local planning and factual assembly.
- `context.ts`: privacy-conscious context fingerprint.
- `repository.ts`: immutable snapshots, persistence, revision/idempotency checks and current-context status.
- `http.ts`: local access, bounded JSON, safe status/error responses.
- `src/components/drafts/`: generation controls, editor/recovery and saved list.
- `readMatchingSnapshot` is reused so drafting and matching share one eligibility/evidence policy. Existing matching APIs still return only their intended fields.

`GET /api/ai/status` reports local model availability and whether the process-wide inference slot is busy. CV import and draft planning cannot run inference simultaneously in the same process. Cancel request aborts pending inference; cancellation before persistence creates no draft. A completed draft may already exist, so retries retain the request UUID. `GET /api/drafts` accepts optional founderId and bounded page. `POST /api/drafts` accepts requestId, founderId, expectedProfileRevision, tone and LOCAL_AI/EVIDENCE mode. `GET /api/drafts/[id]` reads saved text/snapshot/status. `PUT /api/drafts/[id]` accepts only subject/body/expectedRevision. Clients cannot replace snapshot, founder, model or original suggestion fields.

All personal endpoints retain local-origin checks and private/no-store headers. Request bodies are byte-bounded. Expected errors include 400/413/415 for malformed requests, 422 for invalid fields or missing background, 404 for unknown/unavailable records, 409 for conflicts 408 for cancellation, 429 for a busy local model, and 503 for unavailable/invalid model generation.

## Verification

- All **99 automated tests passed**; lint, TypeScript and production build passed.
- Eighteen new tests cover short grounded output, no fabricated overlap, email exclusion, invalid model plans, local-only requests, model failures, editor recovery, fresh-database persistence, immutable original/context, stale edits, idempotence, concurrent requests, source/profile changes during/after inference, held founders, strict HTTP input and draft pagination. Existing 81 tests still pass.
- `npm run ai:check` used the real downloaded model with a fictional in-memory background and real sourced founder data; it saved no profile/draft.
- A real production HTTP check on a separate database completed local-AI generation, edit, clean reload, stale-edit rejection, request retry, separate regeneration, profile-change warning, immutable snapshots, response privacy and page HTTP availability. Two drafts were saved only in the temporary test database.
- The default database still has 26 companies, 39 founders, 89 facts, eight contact candidates, zero profiles and zero drafts; integrity/FK checks passed.
- Initial Step 6 browser verification was blocked by the connector. A later review completed the browser checks recorded below; full dirty-refresh/restore interaction remains a manual check, with storage logic covered automatically.

## Limits and next step

This is a local single-user app. Model availability depends on the local server and downloaded weights. Bounded plan choices trade unconstrained stylistic variety for traceable factual content. Users can edit all wording, and edits are not automatically semantically verified. There is no generation-time claim of job availability or mailbox verification.

No SMTP client, recipient field or sending action was introduced. Step 7 must add server-enforced self-only sending, explicit review and outreach tracking, and revalidate current context before sending. Public hosting requires separate identity/storage/model deployment decisions. API fees are zero for this local setup; hardware, electricity, download bandwidth and labour are not assumed free.


## Follow-up review and improvements (6 December 2026)

- Re-read the assignment and reviewed profile, matching, source eligibility, draft persistence, privacy, local model and current submission gaps. Sending/tracking remain Step 7; no founder is emailed.
- Fixed recovery handling on initial-load retries: a successful retry offers existing tab edits instead of clearing them. Failed refreshes keep the current form and text visible. Refreshing temporarily disables edits and repeated refreshes so an in-flight read cannot replace newly typed text. Only the explicitly labelled replacement action discards edits after a successful read.
- AI plans must include at least one supported shared-background category when available. Company-fit-only and exploratory founders still work without fabricated personal overlap.
- A real smoke test exposed an invalid project index when no projects existed. Restricted the JSON decoding schema to actual project indices (only -1 when none exist) and supported reason categories/counts. Kept semantic validation as a second check; no silent AI fallback. Planner version is ollama-evidence-plan-v2. The corrected real smoke test passed: 71 words, approximately 2.0 seconds warm.
- Added visible local-model readiness/offline/download guidance, a recheck button, explicit select labels, word count and a suggestion to shorten edited messages over 250 words. Added long-text wrapping in preview/evidence/status areas.
- All 102 tests pass (three additional regression tests), plus lint, TypeScript and production build. npm audit reports zero known vulnerabilities at review time; this is not a security guarantee. Catalog-quality and illustrative per-1,000-founder cost commands run successfully; known coverage limitations remain reported.
- Browser checks on an isolated database passed required profile validation/save, real ranking/evidence, local-AI generation, subject validation, edits/save/reload, copy-success feedback, preview, evidence-only generation as a separate row, list retention of earlier edits, model-offline guidance/failure, changed-background warnings and immutable historical wording. Competing saves triggered the conflict warning without overwriting local text. Stopping the isolated app then requesting the latest draft kept unsaved edits visible with a connection error.
- Inspected desktop and narrow mobile draft layouts and mobile navigation. A read-only mobile width check reported viewport 300px and document width 300px (no horizontal overflow). Requested viewport overrides are not claimed as exact device measurements. Overrides were reset.
- Full dirty-page refresh followed by restoring session edits remains browser-unverified. Recovery storage is automatically tested; this outstanding interaction is not represented as completed. Mailbox deliverability, authenticated reference walkthrough, self-only sending/tracking, GitHub publication and public methodology Google Doc remain pending.

- Final production HTTP checks passed: five page routes, not-found handling, four private/local API routes, invalid filters/IDs, real v2 local-AI generation, editing, immutable snapshots, idempotent retry, no-op revision preservation, stale-edit rejection, separate regeneration and changed-profile warnings. The isolated generation/editing scenario took about 5.3 seconds total, not a latency guarantee. A browser recheck also confirmed latest-version recovery and model readiness after server restart.


## Manual draft recovery confirmation (7 December 2026)

The applicant reported success after adding an unsaved subject tag, refreshing in their regular browser and using Restore edits. Read-only checksum comparisons confirmed that the saved draft and profile were unchanged, the draft remained at revision 1, no temporary subject tag was persisted and no extra test email was created. This closes the draft-editor interaction by user report; it does not claim direct automated observation or manual verification of the separate profile form.


## Current bottleneck review (7 December 2026)

See [the end-to-end audit](bottleneck-review.md) for the latest changes and 181-test verification. Earlier Step 6 counts and empty-database observations above are historical. The current workspace counts drafts against the latest profile revision, eligible founder and evidence fingerprint; historical tests do not mark stale drafts ready.
