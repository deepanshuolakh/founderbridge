# Step 4: editable background

Open http://127.0.0.1:3000/profile or choose **Your background** in the sidebar.

## What works

- Create, save, reload and edit one profile in this local workspace.
- Enter name, optional email/headline/city/introduction, skills and interests.
- Add and remove education, experience and projects (up to ten entries in each).
- Enter a target role, work arrangement, preferred cities and startup sectors.
- See a live summary while typing. It reflects unsaved input; the save status identifies what is persisted.
- Name, target role and at least one skill are required. Collections and text lengths are bounded. Project links accept only HTTP/HTTPS without embedded credentials. Duplicate skills/interests/cities are removed case-insensitively on save.
- Field errors identify invalid input and focus the first affected control. Failed saves retain edits. Failed initial loads block an empty overwrite. Unsaved edits register the browser's leave-page warning (browser support and user interaction determine whether it is shown).
- A revision check prevents an older tab from overwriting a newer saved version. A conflict provides an explicit **Load latest saved version (replaces your edits)** action.

The background screen supports both manual entry and optional PDF/DOCX CV extraction with local AI and mandatory evidence review. Upload and apply do not save the profile; the existing Save background control and revision checks remain authoritative. Matching, drafting and self-only outreach are connected. The live overview uses real data; `/demo` contains labelled fictional fixtures. See [CV import](cv-import.md) for the current import flow.

## How to check

1. Open `/profile`, enter your name, skills separated by commas, and desired role.
2. Optionally add education, experience and projects, plus preferences.
3. Choose **Save background**. Confirm **All changes saved**.
4. Reload. The values and optional entries should remain.
5. Edit a value, remove an entry, save and reload again.
6. To check conflicts: open the saved profile in two tabs, save a change in the first, then try saving from the second. The second must show a conflict. Loading the latest version deliberately replaces its edits.
7. Try an invalid project link or an empty required field. The form should explain the error and retain your input.

The browser smoke test used a separate temporary SQLite database on port 3001. No example background was inserted into the normal database.

## Architecture and API

`ProfileForm` handles editing and save/load states. `form-controls.tsx` contains reusable labelled fields and sections; `draft.ts` converts comma-separated input and stable row keys to structured data. The live preview never adds facts.

The client and API share `src/lib/profile/schema.ts` (Zod). `src/lib/profile/http.ts` handles bounded JSON input, local origin checks and safe errors. `repository.ts` owns persistence and atomic revision checks. Routes import the server-only database client. GET is explicitly dynamic and responses are private/no-store; personal records are not embedded in the static page build.

- `GET /api/profile` → `{ profile: null }` for a new workspace, otherwise `{ profile: { data, revision, createdAt, updatedAt } }`.
- `PUT /api/profile` → profile fields plus `expectedRevision: null` on first creation, or the last saved revision when editing. Returns the new DTO.
- Errors: 400 malformed JSON, 403 non-local/cross-origin access, 409 stale revision, 413 body over 256 KB, 415 incorrect content type, 422 invalid fields, 500 storage failure.
- Next.js can normalise a loopback request URL to `localhost`; origin validation uses the original local Host header so the `127.0.0.1` browser origin is compared correctly. Non-local Host values and mismatched ports/origins are rejected.

Profile data is stored as one `Profile` row (`id = local`). Structured arrays are JSON, validated on writes and reads. SQLite constraints enforce the singleton ID, a positive revision and supported work arrangements. The new migration only adds this table; it does not alter the founder catalog.

The local app's dev/start scripts bind to `127.0.0.1`. There is no multi-user authentication: before any public hosting, revisit identity, authorisation and database deployment. Do not expose this local single-user workspace through a public tunnel. The SQLite file contains personal data and is excluded from source control along with `.env` files.

## Validation

- 51 automated tests pass, including 13 profile/API tests plus 8 editor/recovery tests against an isolated database with real migrations: input validation, persistence through a new connection, stale writes, competing saves, safe errors, origin checks and oversized/malformed requests.
- ESLint and the production build (including TypeScript) pass.
- Browser-verified required-field and unsafe-link errors, complete background save/reload, editing and entry removal, stale-tab conflict/recovery, desktop presentation, 390px mobile layout and navigation. No console warnings/errors were captured on the final checked profile page. Mobile document width equals viewport width (390px).


## Review improvements

- Unfinished edits are now written to sessionStorage in the current browser tab. After a refresh, the editor offers **Restore unsaved draft** or **Discard draft**. It preserves incomplete fields, invalid links and the revision the draft was originally based on. Nothing is automatically committed to the database.
- An older restored draft cannot silently adopt a newer saved revision. The UI requires loading the newer version before saving; copy any edits you want to keep first. A successful save clears the tab's draft. A draft whose content is already saved is ignored and cleared on load, covering a lost save response.
- This recovery is per tab and origin. It is designed for refresh/navigation recovery, not durable backup. Closing the tab normally ends its session; browser crash/session restoration is browser-dependent. Blocked or full browser storage is reported without blocking ordinary database saves. Browser leave-page protection remains in place.
- Context guidance highlights required inputs first, then optional education, projects and interests. These are suggestions, not a matching score or additional requirements. Buttons focus the relevant field or section.
- Errors now use readable field names and entry numbers. Optional email and project links tolerate surrounding whitespace.
- Increased the bounded JSON request limit to 256 KB. The previous 64 KB cap could reject a valid profile containing all supported rows and Unicode descriptions. A real-database regression test verifies this case.
- Navigation no longer switches its active page prematurely when a leave-page warning can cancel the navigation.

### Final review checks

- All 51 tests passed. Editor tests cover incomplete draft round-trips, revision retention, separate storage instances, corrupt/unsupported records, storage failure, clearing only the draft key, data conversion and guidance. API tests include whitespace handling and a valid Unicode profile larger than the previous cap.
- TypeScript, ESLint and production build passed. The changed navigation component was also linted after its final edit.
- Browser checks passed for guidance focus, project validation/readable errors, save and clean reload, clearing drafts after save, stale-tab rejection/recovery, overview filtering/copying/navigation, and the 390px mobile layout/menu. No warning/error console entries were captured on the checked final page.
- Browser automation cancels the unsaved leave-page warning, so the full dirty-refresh/restore interaction was not browser-verified. Its storage/validation logic is covered automatically. To check manually: enter an unfinished profile, refresh, accept leaving if prompted, choose **Restore unsaved draft**, and confirm the values before saving.
- Default database quick_check returned ok; foreign_key_check found zero violations. Existing catalog counts remain 26 companies, 39 founders, 89 typed facts and eight contact candidates. The default profile remains empty; example entries were restricted to an isolated database.
- The running production app returned HTTP 200 for /api/health and /api/profile, with private/no-store profile responses.
- Existing evidence gaps and three catalog review holds remain visible in the quality report and excluded from ordinary catalog queries. No mailbox deliverability claim or new sending capability was introduced.


## Connected matching flow

Step 5 now uses the saved profile at /matches. After saving, the profile screen shows **Find founder matches**. Unsaved draft changes do not affect ranking. See docs/matching.md for the rules, evidence and founder detail views. The Step 5 suite contained 71 passing tests; the current CV-inclusive suite contains 170.


## Manual refresh recovery confirmation (7 December 2026)

The applicant reported that an unsaved Short headline edit survived refresh and Restore unsaved draft in their regular browser. This is user-reported manual verification, not a directly observed automated browser result. Read-only SHA-256 comparisons against the pre-test snapshot confirmed that the saved profile remained unchanged at revision 1, the saved email draft stayed unchanged and CURRENT, and the single self-test/inbox-confirmation history was unchanged. No temporary test edit was written to the database.

## CV import added (7 December 2026)

PDF/DOCX upload now appears above the manual form. Local AI proposes source-backed, editable facts; review confirmation and Apply selected details fill the unsaved form. Job preferences are never inferred. Differing scalar values are unchecked by default, compatible rows fill only blank fields, and existing descriptions are preserved. Applying uses the same tab recovery and original base revision. Save remains explicit. Current implementation and checks are documented in [CV import](cv-import.md).
