# Step 3: database guide

## What is functional now

A local SQLite database stores 26 sourced companies and 39 founders. Prisma generates typed queries, applies versioned migrations, and connects startups to their founders through foreign keys. Zod checks the source JSON before any seed writes. A repository supports listing, sector filtering, detail lookup and summary counts.

This step does not connect the database to the preview UI. Its fictional examples remain explicitly labelled. Profile entry and matching are later steps.

## Commands

Run these from the application directory:

```bash
cd web
npm ci
npm run db:setup
npm run db:inspect
npm run test:db
npm run lint
npm run typecheck
npm run build
```

For an existing install, skip `npm ci`. No API key or .env file is needed for the default local setup. To customise the path, copy `.env.example` to `.env` and change DATABASE_URL to a local SQLite file URL. The default is `file:./prisma/dev.db` relative to web/.

To browse tables visually:

```bash
npm run db:studio
```

Open http://localhost:5555 and select Startup or Founder. Keep the terminal running; Ctrl+C stops Studio. Studio can edit records, so use it to inspect rather than change sourced facts unless you intend to update them. The launcher converts the configured database path to a standard `file:///` URL. Prisma 7.10.1 Studio incorrectly treats the `file:/absolute/path` accepted by migrations as an unsupported protocol; the raw `npx prisma studio --port 5555 --browser none` command therefore fails with our migration URL. The launcher avoids that incompatibility without changing database contents or configuration.

`db:setup` generates the client, prepares the SQLite file, applies stored migration files and seeds the dataset. It does not reset the database. Repeating the seed updates source-backed facts without deleting additional records or overwriting email research. SQLite file preparation uses append mode, so an existing file is never truncated. Use `db:inspect` to read counts and the source register from the actual database.

For a future schema change:

```bash
npm run db:migrate -- --name describe_the_change
npm run db:generate
```

Review the generated migration SQL before sharing it. Do not use reset commands on a database containing data you need.

## Files

```text
web/
  data/indian-startups.json           Reviewed source snapshot
  prisma/schema.prisma               Startup and Founder models
  prisma/migrations/                 Versioned SQLite schema changes
  prisma/prepare.ts                  Safe fresh-file bootstrap
  prisma/seed.ts                     Seed command
  prisma/inspect.ts                  Read-only database inspection
  prisma7.config.ts                  Shared CLI configuration
  src/lib/db/config.ts               Consistent local database path resolution
  src/lib/db/client.ts               Client factory used by scripts and tests
  src/lib/db/index.ts                Server-only cached client for future app features
  src/lib/db/prepare.ts              Non-truncating database file preparation
  src/lib/startups/dataset.ts         Runtime input validation and source loading
  src/lib/startups/seed.ts            Transactional, idempotent import
  src/lib/startups/repository.ts      Typed data access
  src/generated/prisma/              Generated client; excluded from Git and lint
  tests/                             Data validation and real SQLite integration tests
```

The database now includes Startup, Founder, FounderFact, EmailCandidate, Profile, EmailDraft, SendAttempt and OutreachEvent. The Step 7 additive migration preserves exact test content and an ordered event history; see outreach.md.

## Design choices

- SQLite fits the approved single-user local application; no external database account or paid service is needed. It is not a plan for shared multi-user production hosting.
- Each founder references a startup. Deleting a startup with founders is restricted rather than silently cascading away their records.
- Stable slugs and founder IDs allow repeat imports. Startup websites are unique; validation also detects www/non-www domain duplicates.
- Lists such as education and topics use validated JSON because SQLite does not support Prisma scalar arrays. Later matching logic must interpret product labels separately from personal background.
- The import is one transaction: a failure rolls back all its writes. Email research is deliberately outside the fact-import payload.
- Source dates record when a public profile was reviewed, not when the business information last changed.
- No public write API is added in this step. Future profile and email routes need their own validation, and enum values must be validated at that boundary because SQLite does not enforce Prisma enums itself.

## Tooling fixes

Prisma 7.10.1 is pinned through the lockfile and uses the documented better-sqlite3 adapter. This avoids the early-access Prisma 8 SQLite path.

The Prisma CLI in this environment failed to initialise a missing SQLite file with an unhelpful schema-engine error. Preparing an empty file before migrate/deploy resolves it. Both commands include that preparation automatically, and integration tests verify applying the stored migration to a fresh temporary file.

The CLI depended on Effect 3.20.0, affected by [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw). A narrowly scoped npm override selects the published 3.22.1 patch under @prisma/config. Recheck this override when upgrading Prisma; migrations, generation and tests must pass with it. Installation audit reports zero vulnerabilities after applying it.

The tsx CLI uses a local IPC pipe, which can require sandbox permission in Codex. It does not require a network service or API key on your computer.

## Verification

Tests use an isolated temporary SQLite database and clean it up afterwards. They apply the actual stored migration and verify persistence, source metadata, sector filtering, repeat-import updates, preservation of email research, atomic rollback and foreign-key restrictions. Separate validation tests reject malformed dates, missing source links, duplicates and email fields smuggled into the source seed.

Passing automated tests establishes database and importer behaviour. It does not independently verify company facts or email deliverability. See data-sourcing.md for the evidence and its limits.

## Strengthened foundation

The current source format is version 2. The database now has 26 companies, 39 founders, 89 typed source-backed facts and eight separate email candidates. The company set includes established product scale-ups with documented India offices; review the selection notes rather than assume every record is an early-stage India-headquartered startup.

FounderFact keeps education, employment, founded companies, research, projects and interests distinct, with relationship details and evidence for each. JSON background lists are derived compatibility projections. New matching code must use the typed facts. Startup/Founder source arrays state exactly which claims a page supports. Company domains are normalised and unique across imports. A source hash makes repeat imports true no-ops for unchanged records, preserving timestamps; older snapshots are rejected. Manual founder facts and email research survive catalogue refreshes.

Search validates pagination, query and filters, returns consistent counts/pages in one transaction, and excludes review holds and source reviews older than 90 days by default. Inspection can explicitly include those records. Review holds are retained with explanations and never silently deleted.

Useful commands:

```bash
npm run data:quality
npm run db:inspect
npm run email:inspect
npm run email:cost
```

`npm run email:check-domains` is an explicit network operation, separate from offline setup. See email-research.md for its scope. The EmailCandidate table distinguishes published/inferred discovery, ownership attribution and DNS results. Shared addresses cannot be linked to individuals, and a composite foreign key prevents cross-company founder links. DNS-only records are prevented from claiming mailbox verification. Changing an address clears its old DNS evidence; refreshing only its source context preserves checks.

The second migration copies existing Startup/Founder records and their email fields into the expanded schema. Its generated JSON defaults were corrected from `DEFAULT []` (an empty string in SQLite) to `DEFAULT '[]'`; tests use the actual stored SQL. Schema migrations should continue to be reviewed, not accepted blindly.
