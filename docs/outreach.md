# Step 7: self-only test sending and outreach tracking

The send control is below the saved-draft editor. The tracker is at http://127.0.0.1:3000/outreach. This is assignment test sending: founders are context for the email, never recipients. The sender and sole recipient are the same configured Gmail account.

## Private Gmail setup

Nodemailer 10.6.3 (MIT-0, Node >=20) uses authenticated Gmail SMTP with TLS on smtp.gmail.com:465. There is no paid email API or API key. Gmail account limits and policies still apply; this is a small local test workflow, not a bulk sender.

1. Enable 2-Step Verification in your Google Account.
2. Visit https://myaccount.google.com/apppasswords, name the app Proofr Local, and create an app password. Some managed, Advanced Protection or security-key-only accounts do not offer this option.
3. Privately edit `web/.env`:

```dotenv
GMAIL_USER="your-own-address@gmail.com"
GMAIL_APP_PASSWORD="your-google-generated-app-password"
```

The app password must contain 16 letters/digits after removing display spaces. Do not use your regular Google password, paste credentials in chat, or put them in source files. The actual `.env` is ignored by Git and has owner-only permissions; `.env.example` contains blank fields. Existing private values are never overwritten by setup.

From `web/`, verify authentication without sending a message:

```bash
npm run email:verify-smtp
```

Then restart the app (`npm run dev`, or `npm start` after building) to reload the private environment. Verifying authenticates with Gmail; it does not prove delivery or validate a founder mailbox. Google recommends OAuth for general applications; an app password avoids an OAuth application/client setup for this explicitly chosen local assignment workflow. Public/multi-user hosting would need a different identity and credential design.

Official references:

- https://support.google.com/accounts/answer/185833
- https://nodemailer.com/smtp
- https://nodemailer.com/message

## Review and test

1. Save your real background at `/profile`, find a founder and create a current personalised draft.
2. Review subject/body and evidence, make any edits, and save. Unsaved edits, unresolved conflicts and outdated background/evidence block a new send.
3. The self-test panel shows the fixed inbox. Check the review box and select Send test to myself.
4. Open its tracker record. Check Gmail Inbox, Spam and Sent, then record the observation and notes. Inbox confirmation is manual, never inferred from SMTP acceptance.

The test adds `[Proofr self-test]` to the subject and a clear self-test banner to the plaintext email. Exact transmitted subject/body, sender/recipient, reviewed draft revision, source-context fingerprint and message ID are preserved independently of later draft edits.

## Safety and failure handling

- The review checkbox is tied to the displayed inbox and is unavailable until setup loads. Rechecking email setup clears review, so a refreshed inbox must be reviewed again. Saving a new draft revision also clears review.
- The request accepts only a request UUID, expected saved-draft revision, expected configured inbox and `reviewed: true`. The inbox field is a confirmation assertion, not a delivery override. `to`, `cc`, `bcc`, headers, attachments and content overrides are rejected.
- The server builds both SMTP envelope and message addresses from the configured authenticated account. A second transport guard and a database sender=recipient constraint enforce the same rule. Founder/email-candidate addresses are never consulted.
- The SMTP host and TLS policy are fixed. Certificate validation remains enabled; file and URL content access, HTML, attachments and SMTP debug logging are not enabled.
- Before dispatch, one database transaction rechecks saved content revision, current profile/evidence/eligibility, hourly limits, and creates a durable reservation. Network I/O happens after commit, outside any write transaction.
- Retrying the same request UUID reads its original result. A unique dispatch key also blocks a different UUID from sending the same active/accepted/uncertain draft revision. A known failed attempt releases that revision for a separately reviewed, explicit new request; retrying its old UUID never sends again.
- SMTP acceptance, known rejection and uncertain outcomes are separate. Socket disconnects/timeouts and unexpected failures are treated conservatively as uncertain. There is no automatic retry after an ambiguous send.
- If the process dies while a reservation is SENDING, after two minutes reads show UNKNOWN/INTERRUPTED and retain the reservation. This is a display of uncertainty, not proof of failure or a background delivery worker. Check Gmail before taking further action. A new edited revision is a distinct, explicitly reviewed test, not a guaranteed deduplicated SMTP transaction.
- One fresh send runs at a time; the workspace allows five new attempts per rolling hour. Failed attempts count; idempotent reads do not.
- Saved tracking updates use optimistic revisions, append ordered audit events, and preserve immutable tested content. Autoincrement event IDs preserve insertion order even when timestamps are identical. No-op updates add no event/version.

SMTP and SQLite cannot commit atomically. A provider may accept mail just before a process/network failure. Durable reservations reduce duplicate risk and expose uncertainty; this is not a claim of universal exactly-once delivery. If saving the final acknowledgement fails, the reservation remains and the UI tells the user to inspect the tracker/inbox.

## Tracking and privacy

Transport states are SENDING, ACCEPTED, FAILED and UNKNOWN. Observations are NOT_RECORDED, INBOX_CONFIRMED, NOT_RECEIVED and BOUNCED. Observations are explicitly entered by the user; they do not change the provider's transport acknowledgement. Failed/in-progress tests cannot be marked as received. Notes can be saved independently, and outcomes/notes retain an audit trail.

The tracker filters by draft/status and paginates ten records at a time. Each record identifies the intended founder/company, fixed test inbox, exact saved revision, message reference, original content and audit history. It never claims the founder was contacted. Draft versions and test history have separate labels so an edited draft does not rewrite past sends.

There is no automatic open/reply/bounce monitoring or live founder outreach. Credentials are never returned in APIs, put in draft/model context, saved in SQLite or logged in provider errors. All personal endpoints retain local-origin protection, byte-bounded JSON and private/no-store responses. Notes and outcomes stay on this computer.

## Modules and endpoints

- `src/lib/outreach/config.ts`: private configuration and non-secret readiness.
- `schema.ts`: strict input/response contracts.
- `mail.ts`: TLS transport, self-only envelope and redacted outcome classification.
- `repository.ts`: current-context checks, reservation, frozen content, idempotency, limits, outcomes and history.
- `http.ts`: local/private routes and safe errors.
- `src/components/outreach/`: self-test review, tracker and outcome editor.
- `prisma/mail-verify.ts`: authentication-only CLI check.

`GET /api/sending/status`; `POST /api/drafts/[id]/send-test`; `GET /api/outreach?draftId=&status=&page=`; `GET /api/outreach/[id]`; `PUT /api/outreach/[id]`.

The additive migration `20261206143000_self_test_outreach` creates SendAttempt and OutreachEvent. Existing sourced data and drafts are preserved. Restricted references keep historical records attached to their original draft.

## Verification and current limits

Step 7 verification passed 126 tests, including the previous 102 and 24 outreach tests. New coverage includes recipient injection, required review, stale/held context, exact stored content, idempotent/concurrent dispatch, failed versus uncertain outcomes, interrupted reservations, explicit retries, restart without credentials, optimistic note conflicts, immutable snapshots, rate limiting, pagination, SQL constraints, private/bounded HTTP, transport security settings, MIME/envelope routing, and a real SMTP wire round-trip to a disposable loopback server. The SMTP test never connects to Gmail or a real recipient. The first test run found unstable audit ordering with identical timestamps; ordered integer event IDs fixed it.

Lint, TypeScript and production build passed. The dependency install reported zero known vulnerabilities. Browser checks on a separate database with simulated SMTP outcomes covered tracker filtering (including All tests), failure guidance, outcome restrictions, saved notes/observations/audit history surviving reload, immutable tested content, unsaved-edit send blocking and review reset after saving a new draft revision. Desktop and 390px mobile layouts were inspected; mobile tracker/detail width was 390px without overflow. Temporary viewport overrides were reset. The QA app explicitly disables Gmail credentials.

Gmail SMTP authentication was successfully verified on 6 December 2026 using the authentication-only CLI, which did not send email. The applicant subsequently saved their real background, reviewed a local-AI draft and sent one real self-test. Gmail accepted it and the applicant confirmed receipt in Inbox; the tracker saves that observation as INBOX_CONFIRMED with an audit event. Simulated acknowledgements remain separate. The normal database contains the real profile, draft and self-test, with no inserted QA records. The applicant manually confirmed draft and profile refresh/restore on 7 December 2026, with unchanged saved-data checksums. Tracker note changes have an unsaved-navigation warning but no automatic tab-recovery feature.

Local full-flow verification and submission preparation are complete. The source is public on GitHub. The methodology Google Doc is publicly viewable. The authenticated reference walkthrough and final form submission are still open. Do not mark the full assignment complete until those deliverables and checks are resolved.
