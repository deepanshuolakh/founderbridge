# Submission checklist and walkthrough

Deadline from the brief: 7 December 2026, 6 PM IST. Submit at https://tally.so/r/KplXXz after the remaining gates below are closed.

## Ready locally

- Sourced catalog, PDF/DOCX CV import with local AI and evidence review, editable background, ranked founders and sourced person profiles.
- Local-AI/evidence drafting, editing, saved versions and current-context warnings.
- Gmail self-only send implementation, immutable test records, manual outcomes and notes.
- Gmail SMTP authentication verified; one reviewed real self-test accepted and Inbox receipt confirmed by the applicant in the tracker.
- Live workspace, separately labelled fictional demo and private searchable company/POC library.
- Supplied-PDF library: 200 source-listed POCs across 200 companies and 200 business-domain email entries are bundled for reviewers. The larger 1,476-POC import stays private. All contacts remain unverified.
- Portable setup, locked dependencies, migrations, automated checks and GitHub Actions.
- Public source repository: [https://github.com/deepanshuolakh/founderbridge](https://github.com/deepanshuolakh/founderbridge).
- Public methodology: [FounderBridge — Methodology](https://docs.google.com/document/d/1x_yya9dWKRBIhHS8tsXcfq811rtu0BxEEAJmWjUcKh0/edit), shared as Anyone with the link, Viewer. All nine headings and anonymous content access verified; all five converted pages inspected.
- Draft-editor and profile-form refresh/restore passed the applicant's manual checks on 7 December 2026; saved draft/profile checksums and send count stayed unchanged.
- Technical interview walkthrough prepared.

## Required before final submission

- Review the saved background and replace or clear example-domain project links. Creating a fresh draft after a profile change is required before another self-test.

- Complete an eligible authenticated reference walkthrough, or retain the documented access limitation. Do not misrepresent account eligibility or bypass access restrictions.
- Paste separate tool/source and Google Doc links into the form. Supply your own personal details, portfolio and honest hours spent; these are not invented by the project.

The reviewed source has been pushed to the public GitHub repository linked above. Hosted [Project checks](https://github.com/deepanshuolakh/founderbridge/actions) run installation, database setup, source inspection and verification from a fresh checkout, with Gmail disabled. The separate native Google Doc linked above is published with viewer access; its content was checked without login cookies. The form has not been submitted.

## Short database and email-method note for the form

I curated 26 India-connected technology companies, 39 founders and 89 typed, sourced background facts from public company/founder pages and directory profiles. Three company records have review holds; 35 founders are currently eligible. Email research contains eight publicly listed contacts across seven domains, with individual attribution separated from shared inboxes. DNS checks establish mail routing, not verified mailboxes. At an illustrative 2-5 research minutes per founder and INR 300/hour, processing 1,000 founder targets costs INR 10,000-25,000 in labor with zero paid API fees; discovery yield and deliverability remain unmeasured. All assignment sends are server-restricted to my own authenticated test address.

## Draft answers for the actual form fields

Rechecked all 22 fields in the live form on 7 December 2026. The text below is prepared for the applicant to review; it has not been entered into or submitted through the form.

### Tool link and GitHub repository link

Use https://github.com/deepanshuolakh/founderbridge in both fields. The brief accepts a GitHub link with clear setup steps in place of a hosted app.

### Methodology Doc link

https://docs.google.com/document/d/1x_yya9dWKRBIhHS8tsXcfq811rtu0BxEEAJmWjUcKh0/edit

### Startup database

I built the recommendation pool around 26 India-connected tech companies, 39 founders and 89 sourced background facts. Twenty companies came from public Y Combinator directory profiles and six from official company sources. I selected technology businesses whose products and engineering problems fit my interest in startups, including AI and developer tools. Each record retains source URLs, review dates and caveats. Three company review holds exclude four founders, leaving 35 eligible recommendations. Unknown education, experience and interests stay unknown. I also imported 378 companies, 1,476 POCs and 1,983 listed email entries from a supplied PDF into a private research library. A 200-contact business-email sample is bundled for reviewers. Those contacts are labelled unverified and are separate from the startup pool; I have not treated every company as an Indian startup or every POC as a founder.

### Finding and checking founder emails, and cost per 1,000

I would start with official company/team pages and founder-authored sources, and cross-check the person’s current company and role. For the supplied list, I would first validate each POC’s identity and affiliation before treating an address as a founder contact. I retain attribution, purpose, evidence and date rather than guessing addresses. My sample contains eight published contacts across seven domains, separating an attributed founder contact from uncertain name matches and shared inboxes. Syntax and DNS checks distinguish MX, null MX, implicit routing and inconclusive failures; they do not verify mailbox existence or delivery. At an illustrative 2-5 research minutes per founder and INR 300/hour, 1,000 targets cost INR 10,000-25,000 in labour with zero paid API fees. Yield and founder mailbox deliverability remain unmeasured. The real assignment send was restricted to my own Gmail inbox, where I confirmed receipt.

### AI tools and how they were used

I used Codex to plan the architecture, implement modules, debug and review changes, and create tests and documentation. The product runs Qwen3 4B Instruct locally through Ollama without a paid model API. CV import uses bounded local PDF/DOCX parsing, schema-constrained extraction and lexical evidence checks, followed by mandatory user review and explicit apply/save. For email drafting, the model selects a validated plan from supported connections and saved projects; the server assembles factual wording, and the user reviews and edits it. Original text, evidence snapshots, profile revisions and model provenance stay with each draft. A separately labelled evidence-only generator is also available. Automated checks, browser testing, a real local-model run and a reviewed self-send were used to verify the implementation.

### Tech stack

Next.js App Router, React, TypeScript and Tailwind CSS provide the interface and server routes. Zod validates inputs and stored data. Prisma with the better-sqlite3 adapter manages SQLite and versioned migrations. Ollama runs Qwen3 locally, and Nodemailer handles fixed-recipient Gmail SMTP self-tests. Separate profile, catalog, matching, drafting and outreach modules keep validation, persistence and UI responsibilities clear. GitHub Actions checks fresh installation/setup, source exclusions, lint, TypeScript, 188 tests and production build with Gmail disabled.

### Beyond the product (optional)

I would first improve evidence coverage and let users challenge relevance reasons or correct sourced facts. I would measure match usefulness, factual errors and conversations generated before adding more automation. CV extraction already includes an editable evidence-confirmation screen; next I would evaluate extraction completeness on a diverse, consented CV set and add OCR for scanned documents. A multi-user version would add authentication and ownership, PostgreSQL, encrypted credentials or OAuth, durable sending workers, source-refresh jobs and provider feedback. I would keep user review and uncertain delivery states explicit, and introduce embedding retrieval only if measurements showed a need.

### Fields the applicant must supply or personally confirm

- Email used in the original application, phone/WhatsApp number, college and study/graduation year.
- LinkedIn URL; GitHub profile URL is https://github.com/deepanshuolakh.
- Optional portfolio/project links and an honest estimate of hours spent.
- A show they like, their favourite protagonist with a genuine reason, and their top three shows.
- Optional additional comments, including any relevant access limitation they choose to disclose.
- The final checkbox confirming they read the brief and this is their own submission. Do not automatically attest on their behalf.

The form has not been filled or submitted. The applicant will supply personal answers, actual hours and their attestation. See the paste-ready project answers in the final response and local artifacts/submission-answers.txt.

## Five-minute demonstration

1. Start on `/`: explain that counts and progress come from the real local database. `/demo` contains fictional design examples.
2. At `/profile`, demonstrate PDF/DOCX import, evidence review and selected application using a fictional CV. Explain that import does not save, preferences remain manual and Save background uses revision checks.
3. Open `/matches`, show a ranked founder and distinguish shared background from company fit. Open its evidence links.
4. Generate a local-AI draft, show the used facts, edit/save it and explain why regeneration preserves old versions.
5. Review the displayed fixed inbox and saved email, send a self-test, then inspect `/outreach`. Explain acceptance, uncertainty, failure and your manually recorded receipt outcome.
6. Show the methodology, clean setup command and test output. State remaining limitations candidly.

## Source maintenance commands

From the repository root:

```bash
git status --short
git diff --cached --stat
cd web
npm run submission:check
```

The local main branch tracks origin/main on the published repository. Review and check later changes before committing and pushing them. Credentials and the private database stay outside Git.
