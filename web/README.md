# Proofr web app

See the [root README](../README.md) for portable setup and current verification limits.

```bash
npm ci
npm run setup
npm run dev
```

Use Node 22. Setup preserves an existing `.env`, creates/migrates local SQLite, and imports the curated source snapshot. Open http://127.0.0.1:3000. `/demo` is the fictional design sample; the main workspace uses real data.

`npm run check` runs lint, TypeScript, 188 isolated tests and production build. `npm run ai:serve`, `ai:pull` and `ai:check` support local CV extraction and optional AI drafting. `npm run email:verify-smtp` checks optional private Gmail configuration without sending email. Only the separately reviewed self-test control sends, and its sole recipient is the authenticated user's own inbox.

Local AI and Gmail authentication have been verified. The real background-to-draft-to-self-test flow has passed: Gmail accepted one test and the user confirmed Inbox receipt in the tracker. No founder has been contacted. The public source is [deepanshuolakh/founderbridge](https://github.com/deepanshuolakh/founderbridge). The [methodology Google Doc](https://docs.google.com/document/d/1x_yya9dWKRBIhHS8tsXcfq811rtu0BxEEAJmWjUcKh0/edit) is publicly viewable; remaining manual checks are listed in [submission notes](../docs/submission.md).

Upload a PDF/DOCX CV at `/profile`, review each excerpt and editable suggestion, apply selected details, then choose **Save background**. Import alone never saves or replaces your profile. See [CV import](../docs/cv-import.md) for setup, privacy and limits.

The private company/POC library is at `/contacts`. Import with `npm run contacts:import -- /absolute/path/contacts.json`; see the root README and docs/contacts.md. Actual contacts remain local and unverified.

Fresh checkouts automatically show the bundled public sample of 200 POCs/companies and 200 listed emails at `/contacts`. No PDF import or optional service is required to browse the sample. An existing private import takes precedence.
