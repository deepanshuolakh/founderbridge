# Submission checklist and walkthrough

Deadline from the brief: 7 December 2026, 6 PM IST. Submit at https://tally.so/r/KplXXz after the remaining gates below are closed.

## Ready locally

- Sourced catalog, editable background, ranked founders and sourced person profiles.
- Local-AI/evidence drafting, editing, saved versions and current-context warnings.
- Gmail self-only send implementation, immutable test records, manual outcomes and notes.
- Gmail SMTP authentication verified; one reviewed real self-test accepted and Inbox receipt confirmed by the applicant in the tracker.
- Live workspace and separately labelled fictional demo.
- Portable setup, locked dependencies, migrations, automated checks and prepared CI.
- Methodology draft using the brief's nine headings, plus an interview walkthrough.

## Required before final submission

- Complete the manual dirty-refresh/recovery check, or retain that explicit verification limit.
- Complete an eligible authenticated reference walkthrough, or retain the documented access limitation. Do not misrepresent account eligibility or bypass access restrictions.
- Review the source, run `npm run submission:check`, publish it to your GitHub account and verify the setup instructions from a clean checkout.
- Import the prepared methodology into Google Docs. Review it, set link access to Anyone with the link, Viewer, and check the resulting link signed out. A DOCX/Markdown file is not a substitute for the required Google Doc link.
- Paste separate tool/source and Google Doc links into the form. Supply your own personal details, portfolio and honest hours spent; these are not invented by the project.

GitHub and Google Drive connections were suggested but not confirmed. Local preparation does not publish either artifact. Public publication should follow review of the concrete source and document.

## Short database and email-method note for the form

I curated 26 India-connected technology companies, 39 founders and 89 typed, sourced background facts from public company/founder pages and directory profiles. Three company records have review holds; 35 founders are currently eligible. Email research contains eight publicly listed contacts across seven domains, with individual attribution separated from shared inboxes. DNS checks establish mail routing, not verified mailboxes. At an illustrative 2-5 research minutes per founder and INR 300/hour, processing 1,000 founder targets costs INR 10,000-25,000 in labor with zero paid API fees; discovery yield and deliverability remain unmeasured. All assignment sends are server-restricted to my own authenticated test address.

## Five-minute demonstration

1. Start on `/`: explain that counts and progress come from the real local database. `/demo` contains fictional design examples.
2. Save your real background at `/profile` and explain the factual confirmation/revision model.
3. Open `/matches`, show a ranked founder and distinguish shared background from company fit. Open its evidence links.
4. Generate a local-AI draft, show the used facts, edit/save it and explain why regeneration preserves old versions.
5. Review the displayed fixed inbox and saved email, send a self-test, then inspect `/outreach`. Explain acceptance, uncertainty, failure and your manually recorded receipt outcome.
6. Show the methodology, clean setup command and test output. State remaining limitations candidly.

## Publication commands after reviewing the files

From the repository root:

```bash
git status --short
git diff --cached --stat
cd web
npm run submission:check
```

Use the connected GitHub workflow or your Git client to commit with your own configured identity and publish the reviewed source. No GitHub URL, author identity or public-sharing completion is invented in this project.
