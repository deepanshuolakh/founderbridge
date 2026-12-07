# Technical walkthrough

## Explain the product in one minute

The app helps a job seeker discover Indian startup founders from a small sourced catalog, understand why each match is relevant, write a factual introduction and test it only in their own inbox. Every factual connection has evidence; unknown information stays unknown. The current version is local and single-user.

## Follow one request through the code

```mermaid
flowchart LR
  CV[PDF or DOCX] --> E[Bounded parser and local extraction]
  E --> V[Evidence review and selected merge]
  V --> P[Explicitly saved profile]
  P --> M[Source eligibility and rule scoring]
  C[Curated founder facts] --> M
  M --> F[Ranked list and founder evidence]
  F --> D[Validated local AI plan]
  D --> R[Factual renderer and immutable draft snapshot]
  R --> U[User review and saved edits]
  U --> S[Durable self-only send reservation]
  S --> G[Gmail SMTP outside write transaction]
  G --> T[Accepted, failed or uncertain result]
  T --> O[Manual inbox outcome and notes]
```

## Decisions you should be able to defend

| Decision | Reason and practical limit |
| --- | --- |
| CV import with review | PDF/DOCX parsing and local Qwen propose editable, excerpt-backed facts. Lexical evidence checks cannot prove meaning; human review is required. Apply updates only the unsaved form. |
| Curated small database | Quality and provenance matter more than size. It is still biased and does not prove hiring availability. |
| Explainable matching | Six bounded categories keep order reproducible and source-backed. Points are not probabilities. |
| Constrained local AI | The model chooses actual evidence/projects; fixed rendering prevents invented claims. Wording has less variety. |
| Shared local-model slot | CV extraction and drafting cannot compete for inference memory in one process. Busy requests retry explicitly; public multi-process deployment needs a durable queue. |
| Current workspace readiness | Count drafts against current profile/evidence fingerprints; retain historical sends without treating them as readiness for changed content. |
| SQLite and Prisma | Easy local setup and transactional persistence. Public multi-user deployment needs identity and storage changes. |
| Snapshot each generation | Old drafts preserve the exact background/evidence used. Regeneration never replaces manual edits. |
| Optimistic revisions | A stale browser cannot silently overwrite newer text or notes. The user resolves conflicts explicitly. |
| Reservation before SMTP | Retries can read a durable result instead of sending twice. SMTP and SQLite cannot commit atomically; uncertainty stays explicit. |
| Fixed self recipient | Both message and envelope come from private server configuration; injected recipient fields are rejected. |
| Manual delivery outcomes | SMTP acceptance does not establish inbox receipt or a founder reply. No automatic tracking is invented. |

## Bugs that informed the implementation

- The installed Ollama engine rejected long string bounds in the decoding grammar. Keep structural/source-ID constraints in decoding and enforce all length limits with Zod afterwards. A real-model smoke test found this; mocked tests alone did not.
- The PDF proxy exposes cleanup through its loading task rather than `destroy()` on the proxy; actual parser fixtures caught the mismatch.


- Next.js normalized loopback hostnames, causing valid saves from 127.0.0.1 to fail origin checks. Compare the original strictly local Host with Origin and retain a regression test.
- CV and draft inference could compete for local-model memory. A shared runtime slot rejects competing inference before model calls; evidence-only drafting stays available.
- Raw CV character length ignored schema/source-line overhead. Bound the full prompt before inference and reserve output space; reject oversized input explicitly.
- The local model selected a project index when none existed. Restrict decoding to actual project indices and supported categories, then validate semantics again.
- Initial-load retries could clear tab recovery. Offer existing edits on a successful retry; keep the form visible on failed refreshes.
- Audit events shared a timestamp, so random UUID order could reverse the story. Autoincrement event IDs preserve insertion order.
- A failed test row initially implied it was sent. Display its test inbox and transport status separately.

## Testing boundaries

The automated suite covers schemas, exact alias normalization, evidence provenance/freshness, database migrations and persistence, source holds, race/conflict behavior, deterministic rendering, mocked model failures, privacy, send reservations, envelope/MIME restrictions and local SMTP protocol behavior. Browser checks use a separate database; simulated outcomes are labelled as test fixtures in the verification notes. Real model inference and Gmail authentication have separate smoke checks.

The real background-to-draft-to-self-test flow passed: Gmail accepted one reviewed test and the applicant confirmed Inbox receipt; the tracker retains that observation. The source is public on GitHub and the separate methodology Google Doc is publicly viewable. The authenticated reference walkthrough remains incomplete. The applicant manually confirmed draft and profile refresh/restore; read-only checksum comparisons confirmed unchanged saved data. The authenticated reference walkthrough and final form submission are not claimed complete.

## What changes at scale

Add authenticated ownership, PostgreSQL, encrypted credentials/OAuth, a durable delivery queue, source-refresh jobs, provider feedback and observability when the product needs them. Measure relevance and source errors before introducing embedding retrieval or less constrained AI generation. Keep review and accurate delivery states throughout.
