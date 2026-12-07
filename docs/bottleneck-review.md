# End-to-end bottleneck review

Reviewed 7 December 2026. The scope is the existing local, single-user assignment product; this review adds no paid dependency or database migration.

## Priorities and implemented changes

| Priority | Bottleneck | Improvement |
| --- | --- | --- |
| 1 | CV extraction and draft inference could compete for local model memory/time. | One process-wide model slot across route bundles. Competing inference returns 429 and retry guidance; availability shows busy state. Evidence-only generation remains available. Draft cancellation reaches inference and is checked before persistence; the same request ID safely retries a completed request. |
| 2 | Introductions used project names alone and planners considered only five of ten supported projects. | Both planners consider all ten. Evidence-only selection ranks literal topic overlap in projects/skills, with stable ordering. A complete bounded user-written contribution sentence can be included verbatim and retained in used-fact evidence. Skill proficiency qualifiers survive rendering. |
| 3 | Any historical draft or inbox confirmation could imply readiness after the background/evidence changed. | The dashboard counts current profile/evidence fingerprints and distinguishes drafts needing updated context. Review holds revoke readiness. Historical drafts and test results remain accessible as history. |
| 4 | Raw CV length ignored prompt schema and line-reference overhead. | Preflight bounds the actual prompt content to 22 KiB and 300 source lines, reserves output capacity, and chooses 8K/16K context using a conservative estimate. Oversized input receives an explicit error; source text is not silently cut. |

## Evidence and remaining limits

Initial measurements on this machine found matching around 8–30 ms warm after an approximately 81 ms first call, and workspace reads around 8–15 ms. These are five-call observations on a 39-founder catalog, not a performance benchmark. Query caching, embeddings, a new database and extra infrastructure would not address the observed bottlenecks.

The catalog still limits product usefulness: 35 founders are eligible, and four have identity/role evidence without fresh typed background facts. The dashboard now makes that coverage visible. Improving this needs additional verified research and diverse user feedback; invented facts or a higher ranking score cannot repair missing evidence. The sample remains Bengaluru/AI weighted, and inclusion does not establish hiring availability.

CV semantic correctness still requires review. There is no OCR or broad accuracy evaluation across layouts/languages. The prompt estimate is not a tokenizer proof, and rejection of long input trades completeness for predictable local resource use. The model slot coordinates one process only; multi-user/multi-process hosting would require ownership, durable scheduling and stronger isolation.

Project selection uses lexical overlap, not measured semantic relevance. Contribution text is self-reported, bounded and verbatim; users still review whether the selected sentence communicates their work accurately. The renderer may omit optional blocks to preserve its message length bound.

## Verification

- Lint, TypeScript, all 181 tests (178 application/data tests plus three publication-guard tests) and the production build passed.
- New regression coverage includes inference contention in both directions, cancellation without persistence, idempotent retry, all ten project choices, literal contribution/proficiency preservation, stale workspace readiness, source holds and CV prompt preflight without model calls.
- A production app with a separate temporary SQLite database and Gmail disabled passed real local CV extraction, concurrent-model rejection, evidence-only generation during extraction, real local AI drafting, idempotent retry, profile-change context checks and eight page routes. Original CV contents and extracted personal facts were held in memory, not added to public fixtures.
- On this machine the supplied CV returned 36 reviewable facts in about 34 seconds, including four projects; the subsequent local AI draft completed in about four seconds. These single-run observations do not establish general latency or extraction accuracy.
- No real email was sent during this review. Read-only checksums confirmed that the normal saved profile and draft were unchanged, with one real self-test and three events. Browser checks verified busy controls, stale readiness/protected sending, cancellation, retry and current-draft recovery; no console warnings/errors were captured.

## Next step

Review the applicant's saved background and real project links, then use the existing submission checklist for a final demonstration and personal form completion. Final submission and the applicant's own-work attestation are not performed by the app or this audit.
