# Company contact library

The applicant supplied a 22-page company/POC PDF. The brief still calls for independently sourcing an India-startup recommendation pool. The new library therefore preserves the public catalog's provenance while making supplied leads useful as separate local research.

The conservative initial private import accepted 378 companies and 1,476 POCs, with 1,983 listed email entries. At the applicant’s explicit request, a 200-contact evaluation subset is now public in `web/data/company-contacts-sample.json`: one POC from each of 200 companies and one work-looking email each. Selection excludes personal mail providers and requires a company-name/domain similarity heuristic; that does not verify ownership or affiliation. Names, source-listed roles, LinkedIn links and source-page references are retained. No phone or alumni fields are exported. These counts are neither verified mailbox counts nor additional Indian startup/founder counts. Only unambiguous LinkedIn-linked row groups were accepted; unsupported layouts, absent anchors and ambiguous rows were omitted. The PDF is not fully transcribed.

At `/contacts`, search company/person/role/email, filter source-listed founder titles, page through twenty results and inspect original page references. Role/identity/affiliation need independent checks; title matching is not role verification. The PDF's alumni flags never become a personal matching signal. Source mismatches can exist even in structurally legible rows. The library has no send control and does not use contact data in a model.

## Reproduce

Install Python and the open-source `pypdf` package in your own environment, then from the repository root:

```bash
python3 scripts/extract-contact-pdf.py /absolute/path/company-list.pdf /tmp/contacts.json
cd web
npm run contacts:import -- /tmp/contacts.json
```

The standalone extractor is for spreadsheet-style PDF text with recognizable LinkedIn-linked groups; it is not a generic OCR/table service. It examines text runs rather than flattening overlapping table columns. Company-name/URL alignment and person/role/link positions must meet conservative checks. It does not fetch source links or validate contacts. Review the accepted subset against the original PDF.

The JSON importer enforces schema, source fingerprint, valid LinkedIn URLs, per-field limits and an 8 MiB file bound. The library uses a private local JSON store so no application-database migration or replacement is needed. Duplicate company/person links are merged, replacement uses atomic rename and invalid imports preserve the previous library. No phone numbers are accepted. Files use restrictive permissions and are ignored by Git; the publication guard also rejects a force-staged private library. Tests use fictional import fixtures and also validate the explicitly authorized public sample’s contract. The larger private import and original PDF remain excluded from Git.

`GET /api/contacts` enforces local-origin access, private/no-store responses, bounded search/filter/page values and twenty-row pagination. Missing data is a normal empty state; corrupt data returns a safe retry error. No arbitrary source file path is accepted from the HTTP client.

This is a private supplement. Importing it does not revise the real background, saved drafts or email history, and does not change the server's fixed self-test recipient. A fresh public checkout automatically reads the bundled 200-contact sample, so reviewers can search, filter and paginate immediately. An existing private import takes precedence; a damaged private file produces an error rather than silently swapping datasets. The UI identifies which dataset is displayed.
