# Proofr Outreach

A local workspace for discovering Indian startup founders, understanding shared background, writing evidence-based introductions, and testing an email only in your own inbox.

## Run locally

Use Node 22 (tested with 22.16.0) and npm. Git is needed for source-package checks and their regression tests. For a fresh checkout, run:

```bash
git clone https://github.com/deepanshuolakh/founderbridge.git
cd founderbridge/web
npm ci
npm run setup
npm run dev
```

Open [the workspace](http://127.0.0.1:3000). Setup creates a private `.env` only if one does not exist, applies five versioned migrations, and imports the sourced catalog/email research. Existing private settings and personal data are preserved. SQLite is created locally; no hosted database or API key is needed.

The UI and evidence-based generator work without Ollama or Gmail setup. For a production preview, run `npm run build` then `npm start` instead of the development server. Both bind to loopback. Do not expose this single-user app publicly without authentication and deployment changes.

## Use the tool

1. Open `/profile`: upload a PDF/DOCX CV, review evidence and apply selected details, or enter your background manually. Set your job preferences and choose **Save background**.
2. Explore `/matches`, inspect a founder's background, and check each relevance reason and source.
3. Create a draft, review/edit it, and save. Every generation preserves its own context and original text.
4. Optionally send a reviewed self-test to your configured Gmail inbox, then record the inbox outcome and notes in `/outreach`.

The homepage separates current drafts from drafts needing updated background or evidence, while preserving test history. It displays live progress. `/demo` preserves the separately labelled fictional design sample; its example people are not database records.

## Optional local AI

Install [Ollama](https://ollama.com/) for your platform. On macOS, `brew install ollama` is supported. From `web/`, keep this running in another terminal:

```bash
npm run ai:serve
```

Then download once and check the model:

```bash
npm run ai:pull
npm run ai:check
```

The Apache-2.0 `qwen3:4b-instruct` model is about 2.5 GB. Its constrained plan selects actual supported facts/projects; factual wording is assembled and remains editable. AI failure is reported explicitly. The evidence-only generator is separately selectable. `ai:serve` binds to 127.0.0.1 with Ollama cloud disabled. See [drafting](docs/drafting.md) for provenance and trade-offs.

## CV import

At `/profile`, choose or drop one PDF/DOCX up to 5 MB. Local Qwen extracts editable suggestions, each with a source excerpt. Confirm your review, apply selected details, then save the background. Importing alone never writes your profile. Existing scalar details default to unchecked when they differ; compatible lists merge and preserve existing descriptions. Job preferences stay under your control.

CV import requires the local AI setup above. The parser supports text-based PDFs (up to 20 pages) and DOCX, including headers, tables and embedded HTTP/HTTPS links. It rejects oversized, locked, damaged or unsupported files. Scanned PDFs need OCR first; complex layouts and AI can still miss information. The upload and raw extraction preview stay in memory. Applied details use the existing tab recovery; only explicit saving persists them. See [CV import](docs/cv-import.md).

## Company contacts included for review

Open `/contacts` to search supplied company/POC research by company, person, role or email. Filter source-listed founder titles and inspect the PDF page reference. The library does not send emails or establish shared alumni background. Imported entries are labelled unverified; the independently sourced startup pool still drives matching.

A fresh checkout automatically shows **200 POCs across 200 companies, with 200 listed business-domain email entries**, at `/contacts`. The supplied-list sample is committed as `web/data/company-contacts-sample.json`; no PDF, Python, Gmail or model setup is needed to browse it. Names, roles, company affiliations and mailbox ownership remain unverified. Phone numbers, personal-mail-provider addresses and alumni flags are excluded from the sample. These mixed company/POC leads are separate from the India-startup recommendation pool.

The larger local import contains 378 companies, 1,476 POCs and 1,983 listed email entries. It remains private and takes precedence over the public sample when present. To import another list, use Python/pypdf:

```bash
python3 scripts/extract-contact-pdf.py /absolute/path/company-list.pdf /tmp/contacts.json
cd web
npm run contacts:import -- /tmp/contacts.json
```

The extractor supports unambiguous LinkedIn-linked rows in spreadsheet PDFs; it omits unsupported layouts and does not claim a complete transcription. The importer validates links, source fingerprint and limits, deduplicates rows and atomically stores `web/private/contacts.json`. A private import overrides the bundled sample without altering it. Phone numbers are not imported. Contact data is never sent to a model. See [private contacts](docs/contacts.md).

## Optional Gmail self-test

Privately set `GMAIL_USER` and `GMAIL_APP_PASSWORD` in `web/.env`. Use a Google-generated 16-character app password with [2-Step Verification enabled](https://support.google.com/accounts/answer/185833), never your normal account password. Restart the app after changing settings.

```bash
npm run email:verify-smtp
```

This command checks authentication without sending. The reviewed send control fixes sender and sole recipient to that account; founder contact addresses are never used. Gmail acceptance is distinct from inbox receipt. Retried requests reuse durable reservations; uncertain sends never automatically resend. See [outreach](docs/outreach.md) for setup, limits and failure handling.

## Verify

From `web/`:

```bash
npm run check
npm run data:quality
npm run email:cost
```

The current suite has 188 tests, including bounded PDF/DOCX parsing, CV evidence/merge rules, fresh databases, privacy, local-model failures, conflicts, exact SMTP envelopes, loopback SMTP, reservations, tracking and live workspace summaries. Tests do not use your Gmail credentials or send real email. `check` runs lint, TypeScript, tests and production build. GitHub Actions runs these checks from a fresh checkout with Gmail disabled. See [Project checks](https://github.com/deepanshuolakh/founderbridge/actions) for hosted results.

`npm run db:inspect` inspects the database; `npm run db:studio` starts the supported SQLite table browser at localhost:5555. `npm run submission:check` checks both working and staged publishable Git files for private environment settings, databases, generated content and common credential material without printing secret values.

## Data and implementation

The catalog contains 26 India-connected companies, 39 founders and 89 typed background facts across ten sectors and seven cities. Three company review holds withhold four founders; 35 are currently eligible. Email research contains eight public contacts across seven domains, with attribution and published purposes preserved. DNS routing checks do not verify a mailbox. The sample is Bengaluru/AI weighted and does not establish hiring availability.

Next.js/React/TypeScript, Zod and Prisma/SQLite provide the app. Profile, catalog, matching, drafting, workspace and outreach modules keep validation and persistence separate from the UI. Matching uses six bounded, source-backed categories; points explain order, not hiring probability. SQLite transactions preserve context/revisions; model/SMTP calls run outside write transactions.

## Submission status

Local implementation, tests, browser checks, real local-model inference and Gmail authentication have passed. The applicant saved their real background, reviewed a local-AI draft and sent one self-test. Gmail accepted it, and the applicant confirmed Inbox receipt on 6 December 2026; that observation is saved in the tracker. The applicant manually confirmed draft and profile refresh/restore on 7 December 2026; saved-data checksums stayed unchanged. The authenticated reference walkthrough retains an explicit access limitation. No founder has been emailed.

Source is published at [deepanshuolakh/founderbridge](https://github.com/deepanshuolakh/founderbridge) with setup instructions above. The separate [methodology Google Doc](https://docs.google.com/document/d/1x_yya9dWKRBIhHS8tsXcfq811rtu0BxEEAJmWjUcKh0/edit) is shared as Anyone with the link, Viewer; anonymous access has been verified. Deadline from the brief: **7 December 2026, 6 PM IST**.

- [Submission checklist and form note](docs/submission.md)
- [Methodology with the required nine headings](docs/methodology.md)
- [Bottleneck review and verification](docs/bottleneck-review.md)
- [Interview walkthrough](docs/interview.md)
- [Source register](docs/data-sourcing.md) and [email research/costs](docs/email-research.md)
- [Matching](docs/matching.md), [background](docs/profile.md) and [project decisions](docs/project-decisions.md)

Private `.env` files, SQLite databases, generated clients, dependencies, local artifacts and the third-party assignment PDF are excluded from the publishable source. Keep credentials out of code and do not upload your local database.
