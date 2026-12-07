# Proofr Outreach methodology

Updated 7 December 2026. The real background-to-draft-to-self-test flow is verified, with Inbox receipt confirmed by the applicant. The authenticated reference walkthrough remains incomplete.

## Approach

I built a local outreach workspace for someone exploring Indian technology startups. It turns a person's saved background into an explainable founder shortlist, a sourced person profile, an editable introduction and a self-only email test with a persistent outcome record.

I broke the brief into small modules and implemented the working flow before adding optional features. The background screen supports manual entry and PDF/DOCX import with local extraction, editable evidence review and explicit apply/save. Job preferences remain manual; existing details are preserved unless replacement is selected. The curated database makes the recommendation pool reproducible. Rules make each ranking reason inspectable. A local model helps choose emphasis while factual sentence assembly limits unsupported claims. A separate review action controls sending.

The main workspace shows real progress and next actions. A separately labelled fictional demo preserves the initial design exploration. No test fixture is presented as the applicant's own background, and founders cannot be recipients during this assignment.

## Data sourcing

The stored sample contains 26 India-connected technology companies, 39 founders and 89 typed background facts across ten editorial sectors and seven cities. Twenty companies came from public Y Combinator directory profiles; six additional companies came through official company sources. The shortlist reflects a broad interest in technology startups, including developer tools, AI and product engineering. It is not a verified vacancies list.

I also imported a conservative subset of a user-supplied company/POC PDF into a private contact library: 378 companies, 1,476 POCs and 1,983 listed email entries. These are unverified research leads across mixed company types and geographies. They remain separate from the independently sourced India-startup recommendation pool. The repository includes an explicitly authorized public evaluation sample of 200 POCs across 200 companies, each with one work-looking email. The original PDF, remaining private contacts, personal-mail-provider addresses and phone numbers are excluded from public source; no contact is emailed. Ambiguous layouts are omitted, so this is not a complete transcription.

Each record retains its source, review date and relevant caveats. Additional sources identify which claims they support: company identity, product, India presence, founder identity, role or background. India offices remain distinct from headquarters. Education, employment, research, projects and personal interests retain their different relationships. Unknown degrees, dates and titles stay unknown.

Three companies remain on review hold because product descriptions or founder-role labels conflict. Their four founders are withheld, leaving 35 eligible founders at the current review date. Freshness is enforced at 90 days; future dates and stale evidence do not become scoring facts. The sample is still biased toward Bengaluru (18 companies) and AI. Official product-source corroboration covers 21 of 26 companies, not every field on those companies.

For example, [DrDroid's team page](https://drdroid.io/about-us/) supports named founder education and explicit interests. The repository's source register and validated JSON snapshot preserve the broader selection and review notes. Collection used small public-page research and manual curation; it did not bypass sign-in barriers or run bulk scraping.

## Email-finding method

I first establish founder and company identity, then look for explicitly published business contacts on official team/contact pages or founder-authored posts. I store the exact source, attribution evidence, review date and published purpose. An inferred naming pattern, a shared support address and an explicitly attributed founder address remain separate categories.

The working research sample has eight published contacts across seven domains: one explicitly attributed founder contact, one unconfirmed founder-name match and six shared inboxes. It contains no guessed addresses. Some shared addresses are published for support or events; public visibility does not establish job-outreach suitability or consent.

The implementation checks syntax, company attribution and public DNS mail routing. It handles MX, null MX, implicit A/AAAA routing, missing domains and inconclusive failures separately, following [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321) and [RFC 7505](https://www.rfc-editor.org/rfc/rfc7505). All seven sampled domains had MX records at the recorded check. No founder mailbox was verified and no founder received an email. DNS routing cannot establish mailbox existence, ownership, catch-all behavior or inbox delivery.

For 1,000 founder targets, the planning formula is targets x research minutes / 60 x hourly rate. At an assumed INR 300/hour:

| Research minutes per founder | Labour hours | Labour cost, INR | Paid API fees, INR |
| --- | --- | --- | --- |
| 2 | 33.33 | 10,000 | 0 |
| 3 | 50.00 | 15,000 | 0 |
| 5 | 83.33 | 25,000 | 0 |

These are explicit assumptions, not measured throughput or a promise to discover 1,000 addresses. Discovery yield and mailbox deliverability remain unmeasured, so I do not quote a cost per 1,000 verified mailboxes.

## Matching and personalisation

The ranking scores the entire eligible pool before filtering and pagination. Exact normalization and explicit aliases recognize known variants while preserving different campuses, organizations and technical terms. Each category contributes once and retains the user's fact, catalog fact, explanation, source and review date.

| Signal | Points | Interpretation |
| --- | --- | --- |
| Shared institution | 36 | Supported personal background |
| Shared organization | 28 | Supported personal background |
| Shared personal interest | 16 | Supported personal background |
| Company topic alignment | 10 | Company fit |
| Preferred sector | 7 | Company fit |
| Preferred company city | 3 | Company fit |

Points explain order; they are not hiring probabilities. Company product topics do not become founder skills or personal interests. A company's city does not establish a founder's residence, vacancy or work arrangement. Company-fit reasons require fresh claim-specific evidence. Ties use shared points, name and stable ID.

The local model chooses a structured plan: opening, subject, up to two supported categories, skill emphasis, an available project and a closing. Decoding options are restricted to the actual facts/projects in that request. Semantic validation additionally requires available shared background to be used. The server assembles factual wording and keeps generated emails short. The user reviews and can edit all wording; manual edits are not automatically fact-checked.

Every draft preserves the original suggestion, profile revision, evidence snapshot, matching version, model digest and context fingerprint. Generation rechecks context after model inference. Regeneration creates a separate draft; optimistic revisions prevent stale edits from overwriting newer work. Changed background, sources or eligibility produce warnings and block a new send from stale context. A test fixture listing IIT Delhi and game development ranks Dipesh Mittal with 52 shared points; that fixture is not a claim about my own education.

## Tools and AI used

I used the Codex coding assistant to plan modules, write and revise code, inspect sources, debug failures and generate verification checks. Tests, source review and browser checks validate its output; generated code is not treated as proof of correctness.

Email planning uses [Qwen3 4B Instruct](https://ollama.com/library/qwen3:4b-instruct), an Apache-2.0 local model of approximately 2.5 GB, through Ollama. The server binds to loopback with cloud features disabled. CV extraction uses a bounded parser and schema-constrained local inference, then checks each value against its quoted source and requires user review. CV contact details reach only the local model; the separate email-planning prompt excludes the user's email. Neither model task has tools. An explicitly labelled evidence-only generator remains available; AI failure never silently becomes an AI-labelled template.

Nodemailer uses Gmail SMTP for the self-test. The user supplies a Google-generated app password privately; it is a credential, not an application API key. No paid model or email API is used. The local coding environment and developer time are not assumed cost-free.

## Tech stack and architecture

Next.js App Router, React and TypeScript provide one UI/server codebase. Zod validates API input and stored JSON. SQLite keeps this local single-user tool easy to run; Prisma and versioned migrations organize persistent storage. The better-sqlite3 adapter avoids a hosted database dependency. Node 22 is the tested runtime family.

Profiles, CV extraction, catalog data, matching, drafting and outreach have separate modules. CV uploads stay in memory; worker deadlines, file/text/page limits and DOCX expansion limits bound parsing. Applying selected details enters the unsaved form and its tab recovery; saving uses the existing profile revision checks. Private data is loaded through local-origin, no-store endpoints. The overview aggregates counts and bounds recent lists; it does not expose message bodies, private notes or mailbox settings. A safe setup command preserves an existing private environment. Automated CI is prepared with Gmail credentials disabled.

Sending first validates the exact saved revision and current evidence, then commits a durable reservation. SMTP runs outside database write transactions. Sender, recipient and envelope are fixed to the authenticated user's account. Request IDs and a unique per-draft-revision reservation prevent duplicate dispatch on retries. Known rejection releases the revision only for a new explicit attempt. Timeouts or crashes remain uncertain and do not automatically resend.

Immutable test records retain exact content and message references. Ordered events and optimistic updates preserve notes and user-observed inbox outcomes. Gmail acceptance and a manually confirmed inbox receipt are separate. There is no automatic open, reply or bounce monitoring.

## Costs

The implemented local runtime has zero paid model/API fees and no required hosted service. Existing laptop hardware, electricity, download bandwidth, Gmail account restrictions and labor remain real costs. The email-research scenarios above make the largest manual cost explicit.

Local inference has been smoke-tested, including a warm 71-word example in about two seconds. A single latency observation is not a throughput, energy or scaled-cost benchmark. At scale I would measure GPU/CPU time, retries, research yield, storage, queue behavior and delivery outcomes before selecting hosting or quoting a per-user operating cost. The small source corpus and SQLite database are inexpensive for the current local workload.

## Limitations and trade-offs

The code, isolated data flow, SMTP protocol round-trip and browser workflows are tested. The applicant saved their real background, reviewed a local-AI draft and sent one test to their own Gmail inbox. Gmail accepted the message; the applicant confirmed Inbox receipt on 6 December 2026, and that observation is saved in the tracker. This demonstrates one real self-test, not founder mailbox deliverability or automatic inbox monitoring. Simulated SMTP acknowledgements in QA are kept separate.

The authenticated Mapped walkthrough is not complete; the reference review covered public pages and records its access limits. The reviewed source is published in the public [FounderBridge repository](https://github.com/deepanshuolakh/founderbridge) with setup instructions and GitHub Actions. This methodology is a separate deliverable. Publishing the source does not publish the running app, private background or local database.

The database is small, manually selected and geographically/product biased. Evidence can become stale. Founder hiring needs, mailbox deliverability and work arrangements are unknown. CV extraction can miss details or misread complex layouts; evidence checks verify textual support, not semantic accuracy. Scanned PDFs require OCR first. General email recipients, multi-user identity, deployment and automatic replies were deliberately deferred. The constrained local planner trades stylistic variety for traceable facts. The applicant manually confirmed draft and profile refresh/restore on 7 December 2026; saved-data checksums remained unchanged. Recovery storage and revision behavior also have automated coverage. The tool is bound to loopback and should not be publicly exposed without identity, storage and model-deployment changes.

## Beyond the product

My next priority would be evidence quality and user correction. Users should be able to challenge a match, fix extracted profile facts and see which source needs review. A small evaluation set of user-rated matches would measure whether the highest-ranked connections are useful and whether explanations stay faithful to their evidence.

Then I would evaluate CV extraction on a diverse, consented document set, add OCR for scanned CVs, improve role/skill context and broaden the startup sample. I would measure useful conversations per reviewed introduction and source-error rates before adding more automation. Review and recipient control would stay central.

For a multi-user version, I would introduce authenticated per-user ownership, PostgreSQL, encrypted credential storage or OAuth, a durable delivery worker, provider feedback handling and operational metrics. SMTP acknowledgement uncertainty would remain explicit. Source refresh jobs would track provenance, change detection and review holds. I would add embedding retrieval only if measured relevance or latency showed a need, while retaining source-backed explanations and user approval.
