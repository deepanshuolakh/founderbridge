# Step 5: explainable founder matching

Open http://127.0.0.1:3000/matches or choose **Founder matches** in the sidebar. The results and founder details now use the real SQLite catalog. The overview's separate design demo remains explicitly fictional.

## Walkthrough

1. Open `/profile`, enter your real background and save it.
2. Choose **Find founder matches** or use the sidebar.
3. Review each founder's role, company, points and reasons. Open **View background & evidence** to see the full explanation and source links.
4. Search names, roles, companies or product descriptions. Filter by sector and company city, or select any supported relevance or shared background only. City aliases include Bangalore/Bengaluru and Gurgaon/Gurugram.
5. Paginate, open a founder, then return to the same filtered results. Filter state lives in the URL.
6. Change and save your background, then return to matches. The revision label and ranking update. **Refresh matches** also re-reads the saved profile.

Without a saved background, the real catalog remains browsable with zero-point exploratory results and a prompt to add a profile. Zero overlap is never presented as a strong connection. Missing founder details are explicitly unknown.

## Ranking decisions

The approved rules-based approach is deterministic, free and inspectable. It uses no model, API key or new dependency. Each category contributes once, so duplicate facts and multiple records in one category cannot inflate the score.

| Category | Maximum points | Evidence required |
| --- | ---: | --- |
| Shared institution | 36 | User-entered institution and a fresh EDUCATION fact for the founder |
| Past organisation | 28 | User-entered organisation and a fresh EMPLOYMENT fact |
| Personal interest | 16 | User-entered interest and a fresh INTEREST fact |
| Company topic | 10 | User skill/interest matching an editorial company topic |
| Preferred sector | 7 | Explicit user sector preference and editorial catalog sector |
| Preferred city | 3 | Explicit city preference and sourced company location |

Shared background contributes up to 80 points; company fit contributes up to 20. The UI keeps these groups separate. Sector/topic labels are editorial classifications grounded in sourced product descriptions, not independent facts about a founder's skills or interests. Company location does not establish founder residence or work arrangement.

Every positive reason includes the user input, catalog fact, explanation, points, evidence URL and review date. Source-specific qualifiers (such as consulting work or exchange study) are retained. Shared institution does not imply the same degree, graduation or cohort; shared organisation does not imply overlapping employment or having worked together.

Only explicit aliases are supported. Normalisation preserves institution campuses and distinctions such as BIT versus BITS, and C versus C++ versus C#. No free-text biography keyword search creates a personal connection. Previously founding a company is displayed separately and is not silently converted into an employment match.

Sort order is total points descending, shared-background points descending, founder name, then stable ID. The complete eligible pool is scored before filters and pagination, so later pages cannot hide a higher-scoring founder. There is no percentage probability, hiring prediction or learned model calibration.

Target role, current city and work preference do not add points because the catalog does not substantiate vacancies, a founder's residence or company work arrangements. Skill matching requires an explicit matching company topic; React alone does not establish React demand at every software startup.

## Eligibility and freshness

- India-connected catalog records (`countryCode = IN`) with `reviewStatus = READY` and a recognised source status (`Active` or `Official website observed`). Closed or unrecognised statuses are excluded.
- Company and founder source-review timestamps must be within 90 days and not in the future.
- Company website and primary company/founder source links must be valid HTTPS URLs without embedded credentials.
- Fact-specific review dates are evaluated independently. Stale facts remain visible with a warning but do not contribute points; unsafe fact links are omitted.
- Held, stale or invalid entities are excluded from both lists and direct detail lookup. A direct URL cannot bypass a hold.

The current stored snapshot has 35 eligible founders. Four founders across Redapto, Kailash Labs and Ressl AI are withheld for the three existing review holds. Counts are calculated from the database and can change with reviews or time. Product corroboration gaps and source notes remain visible in the underlying records; eligibility is not a blanket verification claim.

## Engineering

- `src/lib/matching/normalise.ts`: explicit aliases and canonical comparison.
- `rank.ts`: pure scoring, tie-breaking, freshness policy and version `evidence-rules-v2`.
- `schema.ts`: bounded query validation and serialisable client response contracts.
- `repository.ts`: one database snapshot for profile and founder records, evidence mapping, scoring, filters, pagination and detail lookup.
- `http.ts`: local access checks, input validation, private/no-store responses and safe errors.
- `src/components/matching/`: abortable loading, filter/pagination UI, source-backed detail views and shared reason components.
- `src/lib/http/local.ts`: existing profile origin checks extracted for reuse; the original profile tests still pass.

`GET /api/matches` accepts `q` (up to 100 characters), `sector`, `city`, `connection=all|supported|shared`, legacy `relevantOnly=true|false`, `page` (1–10000) and `pageSize` (1–50, default 10). Unknown/duplicate parameters and invalid bounds return 400. The response includes the saved profile's name, role, work mode, revision and save date; it does not expose the user's email or full background unnecessarily.

`GET /api/founders/[id]` returns the same scored record plus full sourced background. Missing, invalid and ineligible IDs return 404. Both endpoints reject non-local/cross-origin access with 403, return safe storage failures as 500, and send private/no-store headers. Page HTML contains the interface shell; personal matching data is fetched through the protected dynamic API rather than embedded in the static build.

The local app remains single-user and bound to loopback. No schema migration was needed. Rankings are recomputed from saved data rather than stored as stale scores. Before building email drafts in Step 6, preserve the selected facts/reasons and profile revision with each draft so later edits cannot silently change the evidence behind an existing email.

For the curated sample, loading and sorting the entire pool in memory is intentional. A much larger catalog needs candidate retrieval/indexing and measured ranking evaluation. Weights are product defaults, not calibrated quality guarantees. A real user review of their shortlist is still valuable.

## Verification

- All 71 automated tests passed: 51 existing tests plus 11 pure matching and 9 real-database/API tests.
- TypeScript, ESLint and production build passed.
- Integration tests use fresh isolated SQLite databases and stored migrations. They cover no-profile exploration, all-pool ranking, pagination consistency, aliases, filtering/search, detail/list parity, profile changes, stale/future entity reviews, stale individual facts, held-record exclusion, local access, bounded queries and safe errors.
- Pure tests cover category caps, 100-point maximum, evidence retention, duplicate resistance, no invented skills/background, founded-company versus employment distinctions, aliases/campuses/languages, stable ties and freshness boundaries.
- Browser-verified profile save → matches → founder detail; the test IIT Delhi/Game development background ranked Dipesh Mittal at 72 points with linked source evidence. Changing the test institution to IIT Madras recomputed the list with a new profile revision and different leading founders.
- Browser-verified filters, Bangalore alias, empty results, pagination, preserved return filters, no-profile exploration, unknown-background wording and direct access to a held founder. Checked desktop and 390px mobile list/detail layouts and mobile navigation with no horizontal overflow. No warnings/errors were captured on the normal checked main-app pages.
- Test background was stored only in a separate temporary database on port 3001. The normal profile remains empty. Read-only integrity/FK checks passed; catalog counts remain 26 companies, 39 founders, 89 facts and eight contact candidates.

This completes the ranked results and person-profile parts of the brief. Personalised drafting, editing, self-only sending and outreach tracking remain later steps.


## Matching accuracy review: evidence-rules-v2

The review found that city-fit reasons could cite a general primary company page even where a separate source recorded its India office. Fixed this by preserving source kinds, supported claims and individual freshness in the response. City points now cite a fresh source explicitly tagged for India presence; topic/sector points cite fresh product evidence, preferring an official company page when available. The actual evidence URL is retained, rather than replaced by the generic company homepage. Missing or expired supporting evidence contributes no company-fit points. One malformed source entry does not erase other valid independent sources.

The UI now offers **Connection type**: all founders, any supported relevance, or shared background only. Existing `relevantOnly` URLs remain accepted. Counts distinguish shared background, company fit only and exploratory records in the current filtered view, not the full catalog. Company-only results never imply a personal connection. Empty filtered views no longer imply that the entire profile has no useful overlap.

Added campus-specific IIT-D/IIT-B/IIT-M and ISB aliases without merging distinct campuses or similarly named institutions. Kept the existing score weights: the added tests are regression scenarios, not evidence of calibrated ranking quality. User-specific usefulness still requires reviewing the user's real background and shortlist.

Made the desktop sidebar independently scrollable so navigation/footer content remains reachable on shorter screens. No dependency, service, schema migration or normal-database mutation was required.

### Final verification after this review

- All **81 tests passed**, including 10 new cases for claim-specific sources, stale/missing evidence, independent source parsing, current-view counts, shared-background filtering, inactive/stale companies, campus aliases and representative real-sample ranking scenarios.
- TypeScript, ESLint and production build passed.
- Browser-verified save/reload of an IIT-D test profile, correct campus matching, two shared-background results, truthful company-fit-only wording/counts, the Rocketlane contact-information evidence link, preserved return filters, and a third shared connection after adding Freshworks experience.
- Checked invalid-filter recovery, the unchanged overview filter/copy flow, no-profile/zero-match states, unknown founder background, mobile navigation and list/detail width at 390px. At 1280×600 the sidebar had 496px of visible space, 685px of content and `overflow-y: auto`, confirming it remains scrollable. Normal checked main-app console output had no warnings/errors.
- Read-only HTTP assertions passed for dynamic private/no-store matches, algorithm version, count consistency, the precise location source, healthy endpoints, invalid-query 400, held-founder 404 and cross-origin 403.
- Read-only SQLite integrity/FK checks passed. Normal counts remain 26 companies, 39 founders, 89 facts, eight contact candidates and zero profiles. Example background data stayed in an isolated database; the normal app stays running on port 3000.
- Existing verification limit: the browser tool cancels dirty-page refresh warnings. Draft storage/revision recovery logic has automated coverage, but the full unsaved-refresh/restore UI interaction remains unverified in that browser. This review does not claim every possible browser/edge case is proven.

### Assignment alignment through Step 5

| Brief requirement | Current status |
| --- | --- |
| Add background through CV or manual profile | Manual entry, correction, saving and reload implemented; CV upload optional and absent |
| Own India-startup/founder database | Real sourced sample implemented; source gaps and review holds retained |
| Ranked people with role, company and relevance reasons | Implemented with evidence-backed explanations and conservative unknown handling |
| Person experience/background view | Implemented with source-specific facts, notes and unknowns |
| Free tools and no keys committed | No paid service or key was introduced for the completed modules |
| Draft, review/edit, self-only test email, tracking | Future Steps 6–7; not claimed complete |
| End-to-end outreach demonstration | Pending the remaining product modules |
| GitHub setup/submission and public methodology Google Doc | Final submission step; current repository documentation is preparation, not the required public Doc |
| Signed-in reference-tool walkthrough | Remains unverified; see reference-review.md |

The database has known evidence gaps, and no mailbox has been verified. The current modules are tested foundations, not a completed outreach submission.
