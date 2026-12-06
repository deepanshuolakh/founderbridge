# CV import

Added 7 December 2026. The existing manual form remains available; no database migration is required.

## Use it

1. Start Ollama with `npm run ai:serve` in `web/`; run `npm run ai:pull` once and `npm run ai:check`.
2. Open `/profile`, resolve any unfinished recovery/conflict, and choose or drop one PDF/DOCX CV up to 5 MB.
3. Wait for local extraction (up to two minutes). Review every selected fact, edit errors and compare its source excerpt. Expand the full extracted text to check missing information.
4. Confirm the review checkbox and choose **Apply selected details**. Existing differing scalar values are unchecked by default. Selecting them explicitly replaces the corresponding form field. Lists merge; existing nonempty record fields win. Capacity or invalid-field errors block application rather than truncating data.
5. Check job preferences, which are never inferred, then choose **Save background**. Until that action, matching continues to use the previously saved profile. Existing drafts retain their original context; a newly saved background can make them stale under the existing context checks.

Cancellation, retry and discard are available. Import never sends email. The original CV file and preview are not saved to the database, browser storage or application logs. The browser keeps the selected file and preview in memory until discard/apply/refresh; the server uses memory for parsing/inference. Applied profile details use the existing per-tab sessionStorage recovery, and explicit Save writes profile fields to SQLite. Local model memory is not a durable CV archive.

## Architecture and boundaries

- `src/lib/cv/parse.ts` validates extension/MIME/signature and launches the fixed ESM parser worker. The worker has a 20-second deadline, a 192 MB V8 old-generation limit and is terminated on completion, error or cancellation. This is resource isolation, not an OS sandbox or a total process-memory guarantee.
- `parse-worker.mjs` uses MIT-licensed unpdf 1.9.1 (Node 22 compatible) for PDF text and annotation links, with evaluation disabled. It reads at most 20 pages and 32,000 text characters. Image-only/blank, locked and damaged PDFs receive explicit errors. Mixed empty PDF pages produce a warning. No OCR or link fetching occurs.
- DOCX uses MIT-licensed fflate and fast-xml-parser, not HTML conversion. ZIP metadata is bounded to 512 entries, 20 MB expanded total and 8 MB per entry before selected XML is inflated. DTD/entity declarations and macro content are rejected. Document, headers, footers, notes, tables and HTTP/HTTPS hyperlinks are read; deleted text/field instructions are skipped. Only required XML parts are decompressed. Text is grouped into source sections with a total 32,000-character/40-section bound.
- `model.ts` calls only the configured local Qwen3 4B Instruct model at `127.0.0.1:11434`. JSON decoding constrains structure and source IDs; Zod enforces all field limits after decoding. Large string bounds are omitted from the decoding grammar to avoid an installed llama.cpp engine incompatibility, not from validation. Inference has a 120-second timeout and bounded output tokens. AI failure is explicit; it does not silently fabricate a fallback.
- `groundCv` checks the source ID, a contiguous quote, and whole-value support inside that quote, normalizing Unicode, case and whitespace. C and C++ remain distinct. Explicit grouped tags may be split on literal separators and each item rechecked. Unsupported or invalid suggestions are omitted with a warning; duplicates and list capacities are bounded. These checks cannot prove that text was correctly interpreted as a personal fact. Human review is mandatory and extraction may be incomplete.
- `POST /api/profile/import` accepts exactly one multipart `cv` file. Local Host/Origin checks, actual streamed byte limits, private/no-store responses and safe errors apply. One import runs at a time in the local route process. The route has no database dependency. Responses carry source blocks, fact excerpts and model provenance only for the in-memory preview.
- `components/profile/cv/merge.ts` preserves job preferences, defaults scalar replacement off, merges compatible rows by explicit identity, fills only blanks and reports preserved conflicts/capacity errors. Invalid user edits block apply. The UI requires fresh review after suggestion/selection edits. The existing profile endpoint remains the only save path, with its normal optimistic revision protection.

## Verification

The CV tests cover actual PDF/DOCX parsing, headers/tables/links, literal skills, invalid formats/signatures, blank/damaged/oversized documents, XML entities/macros, ZIP expansion, text/page bounds, cancellation/deadlines, unsupported model facts, local endpoints/grammar, model failures, merging, capacity limits, multipart byte limits, origin checks, concurrency and safe errors. Test CVs contain fictional data only.

Real local-model inference and the production upload route were exercised with fictional PDF and DOCX CVs. Browser checks covered 13 source-backed suggestions, editable validation, mandatory/fresh review, apply without database writes, explicit save/reload, default scalar protection, explicit replacement, duplicate prevention, preservation of a manually edited project description, blank-PDF errors and cancellation. No warning/error console entries were captured. The checked narrow browser reported 300px viewport and document widths, with no horizontal overflow; requested viewport overrides did not produce a verified 390px viewport.

The browser used a separate temporary SQLite database with Gmail settings blank. Before explicit Save, the QA database still had zero profile rows after Apply. The normal saved profile, draft and single real email history were not used as test fixtures.

Limitations: no OCR, no guarantee of full extraction or semantic correctness, and no benchmark across varied real CV layouts/languages. The local worker and single-process concurrency guard are designed for this single-user app. Multi-user hosting requires authentication, stronger process isolation, durable resource queues and an explicit file-retention policy.
