# Project decisions and progress

## Collaboration

- Work on one roadmap step at a time. Wait for the user's explicit request before beginning the next step.
- Discuss significant architectural changes before finalising them.
- Explain the implementation and provide reproducible commands.
- Test each module before moving forward.
- Keep assignment requirements in scope; discuss limitations honestly.

## Approved architecture (Step 1)

- Single-user, local-first application; a hosted deployment is a later decision.
- Next.js App Router and TypeScript for interface and server routes.
- Tailwind CSS for styling.
- SQLite and Prisma for persistent storage (to be installed in Step 3).
- Explainable rules for matching; local open-source model through Ollama for drafting.
- Choose the model after checking available memory and performance.
- SMTP sending restricted on the server to the user's own test address.
- Manual profile entry satisfies the initial scope. CV upload is an enhancement.
- Approximately 20 real Indian startups with sourced founder information.
- Separate modules for profiles, startup data, matching, drafting and outreach.
- Core entities: Profile, Startup, Founder, EmailDraft, OutreachEvent.
- Local-first is not a public multi-user deployment. Revisit authentication and deployment storage before exposing the app publicly.

## Roadmap

1. Scope and architecture: approved by the user.
2. App foundation: implemented and verified. Public reference review recorded; signed-in walkthrough remains unverified (see reference-review.md).
3. Database and sourced startup records: implemented and verified; see Step 3 notes below.
4. Background entry and editing.
5. Matching and founder profiles.
6. Personalised email generation and editing.
7. Self-only test sending and outreach tracking.
8. UI polish, full-flow verification and submission documentation.

## Step 2 boundaries

- Set up the app with a simple foundation page, documentation and quality checks.
- Do not implement database records, profile forms, matching, AI or email sending in this step.
- The initial npm attempt failed with ENOTFOUND inside the sandbox; the retry requires network approval.
- Public reference review is recorded separately. Signed-in reference review remains unverified.

## Step 2 verification and tooling

- Installed Next.js 16.5.0, React 19.3.1, TypeScript and Tailwind 4.3.3; package-lock.json records resolved dependencies.
- Switched development and production builds to Next.js's supported Webpack mode with Tailwind PostCSS. Turbopack's CSS worker could not bind its local port, including after a permission retry.
- Used system fonts so builds do not require Google Fonts downloads.
- The scaffold's ESLint 10 conflicted with lint plugin peer ranges. ESLint 9.39.5 satisfies those ranges and passes lint. npm flags ESLint 9 as out of support; revisit plugin compatibility before a longer-term production release. No audit vulnerabilities were reported by installation.
- Passed: npm run lint; npm run typecheck; npm run build.
- Passed HTTP checks against the production server: homepage 200 and expected content/metadata, health endpoint 200 and exact JSON, unknown route 404.
- Inspected the rendered page and stacked workflow cards in the browser at its narrow viewport.
- A production preview is running on http://127.0.0.1:3000. Use Ctrl+C to stop a foreground server; agent-started background server can be stopped by the agent.
- No product features were implemented beyond this step's preview and health endpoint.
- Wait for user feedback and explicit approval before Step 3.

## Step 2 design revision

The user requested a substantial UI/UX redesign before continuing to Step 3.

- Replaced the simple intro page with an ivory, forest-green and coral workspace design, original connection illustration, sidebar, workflow cards and founder/email preview panels.
- Added a mobile navigation menu and responsive stacked layouts.
- Preview-only frontend interactions: sector filtering, selecting a fictional founder, updating the example company/common-ground/email details, and copying the example email with success/failure feedback.
- All sample people and companies are explicitly fictional; these are UI fixtures, not the real dataset due in Step 3. No model generation, persistence, matching algorithm or sending is connected.
- Added keyboard focus styles, a skip link, pressed/expanded control states, a live copy-status message and reduced-motion support.
- Passed production build and lint; the build also checked TypeScript.
- Browser-verified filter updates, founder selection, clipboard success, mobile menu open/close and navigation; no console errors/warnings were captured. Inspected desktop and 390px mobile layouts; mobile document width did not overflow the viewport.
- The refreshed production preview remains at http://127.0.0.1:3000.
- The user accepted the design and deferred further polish until the end, then explicitly requested Step 3.

## Step 3: sourced database

- Added Prisma 7.10.1 with SQLite and the better-sqlite3 driver adapter. Created and applied the initial versioned migration for Startup and Founder.
- Curated 20 real India-based startups and one published founder per company across eight editorial sectors. Source profiles were individually reviewed on 5 December 2026. Each record has an evidence URL, review date and any ambiguity notes.
- Source facts and editorial selection reasons are distinguished. The sample is YC-only, strongly Bengaluru/AI biased, and is not a verified hiring list. It remains a working shortlist for the user's review.
- Added a validated source snapshot, transactional idempotent importer, server-only app client, read repository and inspection command.
- Source roles, unknown background and conflicting information are handled conservatively. Email addresses remain null/UNKNOWN; no discovery or verification was performed in this step.
- Re-seeding updates sourced facts, preserves email research and does not delete records.
- The missing-file bootstrap issue is handled by a non-truncating preparation step before migrate/deploy. The CLI's vulnerable Effect transitive dependency is overridden to its published 3.22.1 patch. See database.md for the advisory and compatibility notes; install audit reports zero vulnerabilities after the patch.
- Passed all 10 validation/integration tests using an isolated fresh database and the stored migration; passed lint and production build including TypeScript.
- Product preview remains explicitly fictional and is not connected to the database in this step. Profile entry remains Step 4; matching and real founder views remain Step 5.
- See docs/database.md for commands and docs/data-sourcing.md for the full source register and limits.
- Wait for user feedback and explicit approval before beginning Step 4.

### Step 3 inspection fix

- The user reported that the suggested raw Prisma Studio command exited with an unsupported file protocol error, so port 5555 never started. Reproduced the issue: Studio 7.10.1 splits protocols on ://, while our migration/adapter URL is file:/absolute/path.
- Added npm run db:studio with a small launcher that converts the configured SQLite path using pathToFileURL to file:///absolute/path. The migration URL and database are preserved.
- Verified npm run db:studio starts Studio on localhost:5555, then opened both Founder and Startup tables in the browser and confirmed real records load. Lint passed. Updated the database guide and app README with the supported command.

## Submission acceptance checklist

- [x] Background profile can be created, corrected, saved and reloaded.
- [x] Real Indian startups and founders have factual records and source links.
- [x] Ranked founder results show role, company and supported relevance explanations.
- [x] Founder detail views include available experience and background.
- [x] Short personalised drafts use supported facts and remain editable.
- [x] A real test email reaches the user's own inbox; real founders cannot receive assignment sends.
- [x] Outreach status and notes persist (self-test transport states and user-recorded inbox observations).
- [x] Founder-email discovery method distinguishes found, inferred and verified addresses.
- [x] Verification limitations and costs per 1,000 founders are documented.
- [x] Free tools or open-source models are used and credentials are excluded from source control.
- [x] Full flow passes on a real sample (including applicant-confirmed inbox receipt).
- [x] GitHub source and reproducible setup README are ready.
- [x] Separate Google Doc is accessible to anyone with the link and follows the brief's heading order.
- [x] Submission answers are prepared with database size, data sources and email methodology.
- [ ] Applicant completes personal answers, reviews their attestation and submits the form.

Deadline in the assignment: 7 December 2026, 6 PM IST.

## Step 3 foundation strengthening

- User explicitly requested stronger foundations and specified a broad preference for technology startups. Kept work within Step 3 and deferred only product modules dependent on later steps.
- Expanded to 26 India-connected product companies across ten sectors and seven cities, including six sourced through official company pages. Established scale-ups and India offices are distinguished from early teams and global headquarters.
- Expanded to 39 founder records and 89 individually sourced typed background facts. Added FounderFact and separate EmailCandidate tables, source-specific evidence claims, normalised unique company domains, review holds and content fingerprints.
- Confirmed product-page evidence for 21 companies. Three official pages were unreadable/inaccessible; two product descriptions conflict with directory data. Product-scope holds affect Kailash Labs/Ressl; Redapto has a founder-title conflict. Normal queries exclude all three holds and reviews older than 90 days.
- Added bounded pagination, city/sector/name search, a quality report, older-snapshot protection, unchanged-import timestamp preservation and retention of manual evidence. Catalogue and email research imports preserve independent verification work.
- Added eight public contact candidates: one explicitly attributable founder contact, one unconfirmed name match, six shared inboxes. Checked seven unique domains: all had MX records; no mailbox was verified and no email or SMTP probe was sent. Published purposes remain visible.
- Added a reproducible cost scenario calculator and docs/email-research.md. Labour assumptions are clearly labelled and not extrapolated into an unsupported verified-mailbox price.
- Reviewed the generated migration and corrected Prisma's DEFAULT [] output to valid JSON defaults ('[]'); SQLite otherwise interprets it as an empty string. SQL constraints enforce contact classification, same-company founder references, typed fact kinds and non-verification of DNS-only records.
- Made a consistent database backup before the migration. Existing records and email fields were preserved.
- Validation and build results are recorded in the final handoff. Stay in Step 3 until the user approves Step 4.

Final strengthening checks: all 30 tests passed; TypeScript, lint and production build passed. Verified all 20 original founder IDs, creation timestamps and email-research fields against the pre-migration backup, with zero foreign-key violations. Live DNS evidence is stored for all eight contacts across seven unique domains; no mailbox is verified.


## Step 4: editable background

- User approved the next step. Implemented manual entry, which meets the brief's CV-or-manual requirement. No new service, paid dependency or model was introduced.
- Added `/profile`, linked it from the shared workspace navigation and overview call to action. Covers personal introduction, skills, interests, education, experience, projects, desired role, work mode, cities and startup sectors. Optional background entries can be added and removed; a live summary reflects entered facts.
- Added the Profile table through an additive migration, a typed repository and GET/PUT `/api/profile`. Zod validation is shared with the client. Bounded inputs, useful field errors, loading/retry states, save feedback and unsaved-change protection are included.
- Atomic revision checks reject stale-tab overwrites and competing first saves. Explicit reload of the latest saved version resolves conflicts. Failed initial loads cannot be mistaken for an empty profile.
- Retained the approved local single-user architecture. Dev/start now bind to loopback; API rejects non-local and cross-origin requests. Public hosting requires an identity/authorisation decision first.
- Browser testing caught Next.js loopback URL normalisation blocking 127.0.0.1 saves. Corrected origin comparison using the original, strictly local Host header and added a regression test. Real browser save/reload and conflict recovery then passed.
- All 41 automated tests passed; lint and production build including TypeScript passed. Browser-verified validation, full profile persistence, edits/removal, conflict recovery, desktop and 390px mobile layout/navigation. Tests used isolated databases. The normal profile is empty for the user to enter their real background.
- See docs/profile.md for the walkthrough, module boundaries, API and limits. Profile UI is functional; overview founder/email fixtures remain illustrative.
- **Stop after Step 4.** Step 5 is explainable matching and real founder detail views; begin only after explicit user approval.


### Step 4 reliability review

User requested a project review, necessary improvements and final verification. Kept work within the completed steps.

- Added per-tab sessionStorage recovery with explicit restore/discard, structural validation for unfinished input, and retention of the original revision. Added optional context guidance and readable field labels.
- Fixed valid large Unicode profiles being rejected by the 64 KB request cap; the bounded limit is now 256 KB. Trim optional email/project URL input consistently. Fixed navigation highlighting changing before a potentially cancelled cross-page transition.
- No schema migration, extra dependency or service was required. The founder catalog and normal user profile were preserved. Skill/institution alias handling stays with the upcoming matching module; CV import remains optional.
- Passed all 51 tests, TypeScript, lint and production build. Browser checks covered guidance, validation, save/reload, draft clearing, stale-tab recovery, overview interactions and mobile presentation. The browser tool cancels dirty-page reload warnings, so full refresh/restore UI verification remains a manual check; draft storage logic has automated coverage.
- Read-only SQLite integrity/FK checks passed, with unchanged catalog counts. Health/profile HTTP endpoints returned 200. Catalog review holds and email verification limits remain explicit.
- docs/profile.md records implementation details, recovery limits and final evidence. Wait for approval before Step 5.


## Step 5: explainable matching and founder profiles

- User explicitly requested the next step. Used the approved rules-based architecture; no new dependency, model, key or schema migration.
- Added /matches and /founders/[id] with real data and private dynamic GET APIs. Navigation and the saved-profile call to action connect the flow. The overview demo remains clearly fictional.
- Capped shared institution/organisation/interest at 36/28/16 points and company topic/sector/city fit at 10/7/3. Each category counts once; every reason retains input, matching fact, source and review date. Points are not calibrated probabilities.
- Used explicit aliases only; preserved campus and language distinctions. Did not infer founder skills from software companies, personal interests from product topics, job openings from a target role, or remote work from a preference. Unknowns remain explicit.
- Scored the whole eligible pool before URL-based filters/pagination. Ties use shared points, name and ID. Captured profile/catalog in one read transaction and return the saved profile revision.
- Enforced READY records, fresh non-future identity sources and safe links for list/detail. Stale individual evidence is displayed but not scored. Four founders in the three existing review-held companies are excluded; the current eligible pool is 35 founders.
- All 71 tests passed (20 new matching/integration tests), plus lint, TypeScript and production build. Browser-verified the full Step 5 flow, changed-background ranking, filters, pages, no-profile/empty/held-record states, source evidence, desktop and mobile layouts/navigation. Normal-app console checks captured no errors/warnings. Tests used an isolated database and the default profile/catalog were preserved.
- See docs/matching.md for the scoring table, eligibility, endpoints and practical limits. Step 6 should store selected evidence and profile revision with generated drafts to prevent context drift.
- Stop after Step 5. Begin personalised drafting/editing only after the user's explicit approval.


### Step 5 evidence and reliability review

User requested necessary improvements and verification against the assignment through the current step.

- Fixed a specific provenance defect: company-city points must cite the actual India-location source, not a generic company page. Product/topic/sector reasons require their own fresh claim evidence. Source kinds, supported claims and freshness are preserved; malformed entries are handled independently.
- Added a shared-background connection filter, retained old relevantOnly URLs, and made counts reflect the filtered view with separate shared/fit-only/exploratory totals. Improved zero-overlap wording.
- Excluded closed/unrecognised source statuses, expanded precise institution aliases and fixed short-screen sidebar overflow. Kept agreed weights and frugal architecture; did not infer unverified hiring information or add services.
- All 81 tests passed; TypeScript, lint and production build passed. Browser/HTTP/SQLite verification evidence and limits are recorded in docs/matching.md. Normal profile/catalog were preserved and the app is running on port 3000. QA profile data remained isolated.
- Rechecked the assignment's background, ranked-list and profile-view requirements. These are implemented. Full outreach, self-only sending, tracking and final submission deliverables remain outstanding. The signed-in reference walkthrough and full dirty-refresh recovery UI check remain explicitly unverified.
- Stay within Step 5 until the user explicitly asks for Step 6.


### Fresh assignment verification

The user requested verification of the current project against the full brief. No new product step was started and no application code was changed.

- Re-read the relevant brief pages and inspected the implemented routes/models and submission status.
- Re-ran all 81 tests, ESLint, TypeScript and a fresh production build: passed. Real database quick_check and foreign_key_check passed.
- Fresh isolated-browser flow passed required-field validation, background save/reload, IIT-D matching, shared-background filtering, source evidence, ranking changes after removing education, overview filtering/copy, pagination, empty results, unknown-background wording and 390px mobile navigation/list/detail width. Checked normal-app console output contained no warnings/errors.
- Live local HTTP assertions passed expected 200/400/404 responses, private/no-store data headers, algorithm version/counts and cross-origin rejection.
- Test background remained isolated; the normal profile remains empty and existing catalog data was preserved. The production app remains available on port 3000.
- Conclusion: implemented Steps 1–5 pass the performed checks; the project does not yet meet the full end-to-end assignment. Draft generation/editing, self-only test delivery, outreach tracking and final submission work remain pending. The local folder is not a Git repository. A public methodology Google Doc and signed-in reference walkthrough are not verified.
- The full dirty-refresh/restore warning interaction remains unverified in the browser tool; its storage/revision logic has automated tests. No mailbox deliverability is verified. These limits prevent an unqualified claim that everything is complete or error-free.


## Step 6: local AI drafts and editing

- User approved the next step and explicitly chose installing a local AI model. Installed Ollama 0.32.0 through Homebrew and pulled the Apache-2.0 qwen3:4b-instruct model (about 2.5 GB) for the 18 GB Apple Silicon machine. Ran the server on loopback with cloud disabled; no login-startup service was configured.
- Implemented bounded structured AI planning over supported facts, followed by factual sentence assembly. This is constrained AI-assisted drafting; unrestricted model prose is not described as verified. An explicitly selectable evidence-only generator is also available, with honest provenance and no silent AI fallback.
- Added additive EmailDraft storage, immutable profile/evidence/model snapshots, original text, context hashes, independent generation versions and edit revisions. Generation revalidates source/profile context after inference. Request UUIDs make retries idempotent; regeneration preserves edits as separate rows.
- Added creation controls on real founder profiles, saved-draft list, editor/preview, copy, original-suggestion replacement, unsaved-edit recovery/warning and stale-context/conflict feedback. New local/private API routes include model status and draft creation/read/edit/list.
- All 99 tests, lint, TypeScript and production build passed. The real model smoke test produced a 67-word grounded introduction in approximately 9.1 seconds. A warm production HTTP scenario completed AI generation/edit/reload/retry/regeneration and context-change checks in about 3.2 seconds total, using a separate test database.
- Existing catalog/profile counts and SQLite integrity/FK checks were preserved. Default profile and draft tables remain empty for real user input. No SMTP, send action or real recipient was added.
- Browser connector and native fallback failed. New draft screens are implemented but not visually/browser-interaction verified; no mobile or clipboard success is claimed for them. Existing dirty-refresh UI verification limits remain explicit. See docs/drafting.md for full setup and validation details.
- Step 7 remains self-only test sending and tracking. Do not begin it without explicit user approval.


### Step 6 follow-up quality review

- User requested a full review and necessary improvements through the implemented step. Re-read the assignment; preserved the agreed boundary before sending/tracking.
- Fixed recovery loss on initial-load retry and kept edits accessible after a failed refresh. Added shared-background inclusion rules and request-specific AI output choices after a real-model check exposed an invalid project selection. Corrected real-model check passed.
- Added model readiness/recheck feedback, word count, concise-email guidance, explicit select labels and long-text wrapping.
- All 102 tests, lint, TypeScript and fresh production build passed. npm audit reported zero known vulnerabilities. Current database integrity/foreign keys and catalog-quality/cost commands were checked; QA records used a separate database.
- Browser verification is now available and covers profile-to-draft generation, editing/reload, copy feedback, preview, separate generations, saved list, stale context, offline-model behavior, conflicting saves and failed-refresh text preservation. Desktop/narrow mobile inspected; viewport overrides reset. Full dirty-refresh/restore interaction remains manual, with storage covered by automated tests. See docs/drafting.md.
- Full assignment still needs Step 7 self-only delivery/tracking and Step 8 submission work. Do not proceed until the user asks.


## Step 7: Gmail self-tests and outreach tracking

- User explicitly requested the next step and selected Gmail. Added Nodemailer 10.6.3 (MIT-0) and TypeScript types. SMTP host/TLS are fixed; sender and sole recipient are the authenticated private GMAIL_USER. No founder/email-candidate address is used, and message/envelope/SQL checks enforce the self-only boundary.
- Added a durable per-revision reservation, request idempotency, immutable tested content/provenance, known rejection versus uncertainty, restart recovery display, explicit retry after known failure, five-attempt hourly limit and ordered outreach events. SMTP runs outside database write transactions.
- Added review checkbox/current-content checks in the draft editor, self-test history and tracker, manual inbox observations/notes, optimistic revision checks and responsive presentation. Fixed a timestamp-tie ordering issue found by tests and avoided labels that imply a failed attempt was sent.
- All 126 tests passed (24 new), lint/TypeScript/production build passed. A real SMTP protocol test used only a loopback test server. Browser checks used an isolated database with simulated statuses, with Gmail explicitly disabled; notes, audit history, filters, send blocking, fresh review on edited revisions and desktop/390px mobile layouts passed.
- Created a SQLite backup before the additive migration; the migration only adds SendAttempt/OutreachEvent and indexes. No QA data was inserted into the normal database. Private .env fields were prepared without printing or overwriting existing values.
- Real Gmail verification is pending private account setup. Configuration validation rejected incomplete settings before authentication, and no email was dispatched. Provided official app-password setup steps. Actual authentication and reviewed inbox delivery remain pending, and the real-send acceptance checkbox stays unchecked.
- See docs/outreach.md for commands, endpoints, trade-offs and verification limits. Stay within Step 7 until user approval for Step 8.


### Step 7 Gmail authentication verified

- User saved the Google-generated app password privately. The real Gmail SMTP verification command passed on 6 December 2026; this authenticated without sending email or printing credentials.
- Restarted the normal app to load the verified private settings. Normal profile/draft/test tables remain empty; no QA data was inserted.
- The next part of Step 7 is the user's real background, reviewed saved draft, self-only send, inbox check and manually recorded outcome. Real delivery remains unverified and Step 8 has not started.


## Step 8: final workspace and submission preparation

- User explicitly moved to Step 8 while deferring their personal background and real self-send. Keep those delivery gates open; no real test or founder email was sent.
- User approved replacing the main fictional preview with a live workspace and preserving the accepted demo separately at /demo. Added local/private aggregate summaries, bounded recent activity, honest acceptance/receipt counts, next actions and tool setup indicators. Reused interrupted-send semantics with the tracker. No QA profile or record was added to the normal database.
- Added safe environment setup, portable README commands, Node 22 guidance, an all-checks command, a prepared read-only CI workflow with Gmail disabled, and a source checker that redacts values and excludes private settings, databases/generated output and credential material.
- All 131 tests, lint, TypeScript and production build passed. A separate source-only copy with no private environment passed npm ci, safe setup/migrations/import, and the entire check command. Dependency installation reported zero known vulnerabilities; legacy ESLint/prebuild-install deprecation notices remain a maintenance consideration, not a runtime error.
- Browser verification on the temporary source copy passed live empty counts, profile-save progress, recent drafts, separate simulated SMTP acceptance versus unconfirmed inbox receipt, desktop and 390px mobile width, and the preserved demo filter/email interaction. Overrides reset; QA Gmail credentials were disabled.
- Prepared the methodology with all nine required headings, explicit costs and verification limits; generated a five-page DOCX for Google Docs import and inspected every rendered page. Added a submission checklist, form note and technical interview walkthrough.
- Initialized local Git for source review. Private .env/database, generated files, artifact outputs and the third-party assignment PDF are excluded. Public GitHub and Google Doc publication are pending unconfirmed account connections and final review; no public links are invented. The source archive is a local handoff, not a submitted GitHub link.
- Remaining gates: real background/reviewed inbox test, final public links, authenticated reference walkthrough/access limitation, and manual dirty-refresh verification. Do not mark the full assignment complete while these remain open.


### Post-Step 8 verification and fixes

- User requested a full review and practical improvements. Re-read the assignment and reviewed the profile, matching, draft, send, tracker and workspace modules without adding a new roadmap step.
- Fixed email review remaining checked after setup refresh: review is now tied to the displayed configured inbox, unavailable during setup/error, and cleared by an explicit setup recheck. Browser regression verified enabled-after-review, disabled-after-refresh, disabled-without-setup, and reset on a new saved draft revision.
- Fixed the source guard scanning only working files while archives use staged files. It now inspects both versions without exposing credential values. Added three regression cases covering a staged private setting hidden by cleaned working content, forced environment inclusion/untracked private-key material, and safe ignored local files/templates.
- Final check passed 134 tests (131 application/data tests and three source-package tests), lint, TypeScript and production build. npm audit reported zero known vulnerabilities; SQLite integrity and foreign-key checks passed. The local model generated a valid 71-word factual draft; Gmail SMTP authentication passed again without sending.
- Browser verification used only a separate temporary database and fake/disabled mailbox settings. Checked edited draft save/reload, local-AI generation/provenance, source-linked shared-background filtering, desktop/390px mobile navigation and wrapping, simulated acceptance separated from receipt, outcome/notes/timeline persistence and disabled send controls. No browser console errors or warnings were observed in that QA session. Viewport override reset and QA tab closed.
- Normal database remains Profile 0 / EmailDraft 0 / SendAttempt 0 / OutreachEvent 0. No real email was sent. Real background/inbox delivery, public links, the authenticated reference walkthrough and full manual dirty-refresh/restore interaction remain open; tests and simulated acceptance do not close those gates. Updated the source ZIP after reviewing both staged and working content.


### Real profile and inbox test completed

- The user saved their actual background, approved review of their highest-ranked sourced founder, and requested a local-AI draft. One 84-word draft was generated, persisted and checked against current profile/evidence; no personal profile, message body or recipient is copied into publishable source.
- The user reviewed the saved draft and sent the self-test through the UI. The durable record reports ACCEPTED. The user then explicitly confirmed receipt in their Gmail Inbox. Saved that observation as INBOX_CONFIRMED with a USER_UPDATE audit event, preserving existing notes.
- Re-read the saved tracker record and workspace summary: one real test, one Gmail acceptance and one user-confirmed Inbox receipt. This confirmation does not claim automated inbox access, founder delivery or repeated deliverability measurement. No additional email was sent by the assistant.
- Updated current submission notes and methodology to replace the deferred-background/delivery statements. Historical earlier-step notes remain chronological. Public links, authenticated reference access and full manual dirty-refresh/restore verification remain open; do not claim the entire assignment is submitted.


### GitHub source publication

- User selected the independent repository name founderbridge and created the empty repository under their own GitHub account. Verified its clone URL, then pushed the reviewed local main branch to https://github.com/deepanshuolakh/founderbridge. No existing repository content was overwritten.
- The initial commit uses the user's existing Git identity. Source checking covered all 160 staged/working files; private environment, databases, personal records, generated output, model files and artifact exports were excluded. Verified unauthenticated public access and matching local/remote commit before updating the submission notes.
- GitHub Actions runs installation, setup/migrations/catalog import, the source guard, lint, TypeScript, all 134 tests and the production build from a fresh Ubuntu checkout, with Gmail settings disabled. The Actions page is the authoritative hosted result; no real SMTP is used by CI.
- The initial hosted Project checks run passed on source commit 7f8a3be, including fresh installation/setup, source inspection, all 134 tests, lint, TypeScript and build: https://github.com/deepanshuolakh/founderbridge/actions/runs/47682811192.
- Source publication does not publish the local app, database or methodology as a Google Doc. The public Google Doc and previously documented manual/reference checks remain open.


### Methodology Google Doc publication

- User requested the next publication step. Imported the prepared DOCX into the active Google Drive account, then used Save as Google Docs to create a native document rather than sharing the uploaded Word file. Named the native file FounderBridge — Methodology.
- Set general access to Anyone with the link and verified Viewer permission was saved. Public document: https://docs.google.com/document/d/1x_yya9dWKRBIhHS8tsXcfq811rtu0BxEEAJmWjUcKh0/edit. No recipient invitations or email notifications were sent.
- Verified anonymous access without login cookies: the document page returned its title without an authentication redirect, and the public text export contained the methodology and self-test status. Exported the native Google Doc to PDF and inspected all five pages; required headings, tables, page numbers and source links survived conversion. Original Word upload remains private.
- Removed obsolete Google-Doc-pending statements from the methodology before import. Updated current submission notes with both verified public links. Full manual dirty-refresh/restore verification, authenticated reference access and final form submission remain open; no final form was submitted.


### Draft refresh recovery manually confirmed (7 December 2026)

- During final submission review, the original in-app browser test tab became unavailable after refresh; that attempt was not represented as a pass. Guided the applicant through the test in their regular browser: add an unsaved subject tag, refresh, restore edits and remove the temporary tag without saving. The applicant reported that restoration worked. This is user-reported manual verification, not a directly observed automated browser result.
- Compared the persisted draft and profile against the pre-test SHA-256 checksums. Both were unchanged; the saved draft stayed at revision 1, no temporary tag was saved, the test count stayed at one and the existing inbox confirmation remained intact. No app code was changed and no email was sent.
- Prepared separate technical answers matching the actual Tally form fields in docs/submission.md. Personal fields, honest time spent, entertainment/preferences and the own-work attestation remain for the applicant; nothing was entered into or submitted through the form.
- Profile-form manual refresh/restore, eligible authenticated reference access and final form submission remain open. Retain those precise limits until verified.


### Profile refresh recovery manually confirmed (7 December 2026)

- The applicant completed the same unsaved-edit refresh/restore check on the background form using Short headline and reported successful restoration. Recorded this as user-reported manual verification rather than a directly observed automated browser result.
- Compared the saved profile and draft with the pre-test SHA-256 snapshots. Both were unchanged, the profile stayed at revision 1, the draft remained CURRENT, the test count stayed at one and the existing inbox confirmation was unchanged. No code was changed and no email was sent.
- Draft and profile manual recovery gates are now closed with this explicit evidence scope. Updated current verification notes and methodology; the authenticated reference walkthrough remains limited by the documented access conditions. Personal form answers and the applicant's own-work attestation still require the applicant, and the final form has not been submitted.

### PDF/DOCX CV import with evidence review (7 December 2026)

- User requested CV upload and automatic extraction, then explicitly authorized implementation. Added an optional local Qwen extraction path above the existing background form; manual entry remains available. PDF/DOCX parsing uses pinned MIT-licensed unpdf 1.9.1, fflate 0.8.3 and fast-xml-parser 5.12.1, with no paid API or database migration.
- Added bounded streaming multipart input, signature/MIME checks, a fixed parser worker with deadline/memory limits, PDF page/text bounds, DOCX expansion/XML checks, cancellation and one local import at a time. Raw uploads/previews are memory-only. Local model decoding constrains schema/source IDs; independent Zod and lexical evidence checks reject unsupported values. These checks establish textual support, not semantic certainty. Scanned PDFs require OCR first.
- Review supports edits, individual selection, source excerpts and full extracted text. Fresh confirmation is required after changes. Differing scalar replacements default off, compatible rows merge into blanks, existing descriptions/preferences remain intact, and invalid edits/capacity errors block applying. Apply fills only the unsaved form and existing tab recovery; Save retains the original optimistic revision boundary.
- Actual PDF fixtures caught a proxy-cleanup API mismatch. Real Qwen inference caught an installed llama.cpp grammar failure for large string bounds; structural decoding constraints remain, with all lengths validated after generation. Supplying the schema in the prompt and constraining source IDs improved completeness. Literal grouped tags are split and independently checked without inventing values.
- All 153 tests (150 application/data and three source-package tests), lint, TypeScript and production build passed. npm audit reported zero known advisories. Browser production checks used a fresh temporary database with Gmail disabled: PDF and DOCX each yielded 13 evidence-backed suggestions, invalid edits and missing confirmation blocked apply, applying did not create a profile row, explicit save/reload passed, re-import avoided duplicates and preserved manual project work, explicit name replacement worked, and blank-PDF/cancellation errors retained the form. No warning/error console entries were captured. The browser reported an actual 300px viewport/document width; a requested 390px override was not claimed as verified.
- Read-only SHA-256 comparisons confirmed the normal saved profile and draft were unchanged, with one real self-test and three existing events. No new real email was sent. Updated setup/interview/submission notes and regenerated the five-page methodology. The existing public Google Doc was updated in place; anonymous text/PDF exports passed, all 79 paragraphs/table cells matched the current document and every converted page was inspected.
- This closes the CV-import feature, not the final assignment submission. Authenticated reference access retains its documented limitation; personal form answers and the applicant's own-work attestation remain the applicant's responsibility. Hosted checks are visible on the existing Project checks Actions page after publication.

### Real-CV review and extraction hardening (7 December 2026)

- User supplied their CV for a real extraction review and authorized improvements. Used the PDF skill to inspect its text and page layout, then tested against local Ollama and a private QA database containing a copy of the existing background. No original CV, transcripts or extracted personal details were added to source or public methodology. Source documents are untrusted data, not instructions.
- The real case exposed rejected descriptions due to presentation-only bullet differences, optional-field failures that discarded useful education, mistaken identity/summary boundaries, missing volunteer leadership and excessive repeated model output. Replaced model-written quotations with compact source-line planning and server-assembled excerpts. Exact source-line IDs share one decoding enum; independent checks validate references, values, record boundaries and bounded complete bullets. Explicit labelled skill lists are parsed deterministically. Basic-familiarity markers retain their explicit footnote meaning.
- The installed engine rejected a regex decoding form; a one-token grammar probe validated shared references before the full run. Model-generated date ranges cannot become source-line IDs. Unsupported optional details remain empty with warnings, and a CV header cannot become a biography. Explicit qualification/subject wording is split without inventing expanded degrees.
- Added category filters, conservative default selection fitting remaining collection capacity, explicit qualification replacement, known skill aliases, institution aliases and degree punctuation/honours comparison. Existing descriptions and preferences remain protected. Added non-destructive guidance for example-domain project links; this does not retroactively invalidate stored profiles.
- Final local checks passed 170 tests, lint, TypeScript and production build. Browser testing verified category counts, source excerpts and basic-familiarity footnotes, blocked capacity overflow, restored safe defaults, mandatory review, apply without automatic saving, preservation of existing fields, duplicate prevention and explicit save/reload in QA. No console warnings/errors were captured. Local inference latency improved substantially on this supplied document; a single-document observation is not a broad performance or accuracy benchmark.
- The normal saved background, email draft and email/event history were preserved and are checked against the pre-review hash/count snapshot. No new email was sent. All new regression fixtures use invented records. The assignment submission/reference-access limitations remain as previously documented.


### End-to-end bottleneck review (7 December 2026)

- User authorized finding bottlenecks, applying improvements sequentially, checking the complete flow and then moving to the next step. Retained the approved local architecture and free tools; no migration or dependency change. See [bottleneck-review.md](bottleneck-review.md) for priorities, reasoning and remaining limits.
- Implemented a shared process-wide model slot across CV/draft route bundles, busy feedback, draft cancellation and cancellation-before-write checks with idempotent retries. Real production contention returned 429/Retry-After while evidence-only drafting remained available.
- Both planners now consider all ten projects. The evidence-only planner ranks project/skill topic overlap; bounded complete contribution sentences remain verbatim and traceable. Generated fixture output retained proficiency qualifiers and a project beyond the first five.
- Workspace readiness uses current profile revisions and evidence fingerprints; old drafts and inbox observations stay historical. Catalog coverage now exposes the four eligible founders with identity/role evidence only. CV preflight bounds schema/source-line overhead before inference and reserves output context without truncating source input.
- Passed lint, TypeScript, 181 tests and production build. The isolated production flow passed the supplied CV (36 reviewable facts, all four projects; approximately 34 seconds), real AI drafting, concurrency, evidence generation, retry, profile-change invalidation and eight page routes. The supplied CV/extracted facts stayed in memory and were not published. These observations are not a broad latency/accuracy benchmark.
- Browser checks verified busy-model controls, literal project contribution and source evidence, stale dashboard/draft warnings, blocked stale sending, Cancel request, successful retry and current-versus-stale dashboard counts. Inspected desktop layout; no console warnings/errors were captured. No new responsive-layout claim is made for this logic-focused change.
- Read-only checksums confirmed the normal saved profile and draft are unchanged, with one real self-test and three existing events. No real email was sent. Five workspace reads after changes took approximately 48 ms initially and 9–13 ms warm on this machine. Static catalog quality and illustrative email-cost commands passed; known sourcing gaps remain explicit.
- Updated submission/interview/setup documentation and corrected historical acceptance-checkbox drift. Next step is the applicant's background/project-link review and final submission preparation; personal form answers and attestation remain theirs.

### Supplied company/POC database and final form preparation (7 December 2026)

- User supplied a 22-page company/POC PDF and authorized completing the remaining work in one pass. They will fill all personal form fields themselves; project answers are prepared without invented personal details, hours or attestation. Rechecked all 22 live Tally fields; the form remains unsubmitted.
- Preserved the independently sourced 26-company/39-founder India-connected recommendation pool required by the brief. Added the supplied list as a private research library at `/contacts`, with a conservative import of 378 companies, 1,476 POCs and 1,983 listed email entries. These are not verified mailboxes, additional Indian startup counts or verified founder identities. Company/POC mismatches and outdated roles in the source remain possible. Unsupported layouts and ambiguous rows are omitted; no complete-transcription claim is made.
- Added an optional open-source Python/pypdf extractor, bounded JSON importer, atomic private local storage, search, source-listed founder-title filter, twenty-row pagination, source-page references and clear unverified status. The PDF's alumni flags do not enter personal matching. No phone numbers are imported, no model receives this contact data and no send control was added to the library.
- Git ignores actual contact data. The source publication guard rejects even a force-staged private library. Regression fixtures are fictional. Invalid replacement imports preserve the previous private library.
- Passed lint, TypeScript, all 186 tests (182 application/data and four source checks) and the production build. Fixed route flags incompatible with the project's existing Next cache configuration. Production HTTP checks passed search, pagination, title filtering, empty results, local-only access, private headers, eight pages and local-model availability; the normal saved draft and existing inbox test remain intact.
- Browser verified actual-source search and role filtering, inspected the desktop layout and captured no warning/error console entries. Updated the existing methodology Google Doc in place with the supplied-list distinction. Anonymous text/PDF exports confirm all nine ordered headings and new aggregate counts; all five rendered pages were inspected. Private contact values were not published.
- The public source intentionally starts with an empty private library until a reviewer imports their own supplied data. Setup and research limits are documented. Authenticated reference access remains limited as previously recorded. Final personal answers and submission belong to the applicant.

### Public reviewer contact sample (7 December 2026)

- Applicant explicitly requested publishing approximately 200 contacts from the supplied database so a GitHub reviewer can use it. Published an exact 200-record subset in `web/data/company-contacts-sample.json`: one POC from each of 200 companies, each with one work-looking email selected using company/domain similarity. No personal-mail-provider address, phone number or alumni field is included. Selection is a heuristic, not verification of affiliation, ownership, current role or deliverability.
- Fresh checkouts automatically use the bundled sample when no private import exists. Private imports retain precedence and a corrupted private file fails visibly. UI labels the active dataset. The mixed POC sample remains separate from the independently sourced India-startup recommendation pool, and no sending capability was added.
- Updated setup instructions with a complete clone/run sequence, contact documentation, submission notes and the existing public methodology Doc. The larger private list and original PDF remain excluded from Git.
- Passed lint, TypeScript, 188 tests (184 application/data and four publication checks) and production build. Added sample contract and fresh-checkout/private-precedence regressions. No real email was sent.
- Verified the production `/contacts` API and browser against an isolated preview with no private library: 200 companies/POCs/emails, ten pages, working search, role filter and pagination, and no console warnings/errors. Removed LinkedIn tracking queries and contact-info overlays from public URLs.
