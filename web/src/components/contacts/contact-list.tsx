"use client";
import { useState } from "react";
import { useResource } from "../matching/use-resource";
import { contactListSchema } from "@/lib/contacts/schema";
export function ContactList() {
  const [q, setQ] = useState(""),
    [search, setSearch] = useState(""),
    [kind, setKind] = useState("ALL"),
    [page, setPage] = useState(1),
    [refresh, setRefresh] = useState(0);
  const params = new URLSearchParams({ q: search, kind, page: String(page) });
  const result = useResource(
    `/api/contacts?${params}`,
    contactListSchema,
    refresh,
  );
  return (
    <>
      <header className="matches-heading">
        <div>
          <p className="eyebrow">YOUR COMPANY CONTACT LIBRARY</p>
          <h1>
            A person behind
            <br />
            <span>every company.</span>
          </h1>
          <p>
            Search company contacts and their listed roles. Every entry needs
            identity and mailbox checks before real use.
          </p>
        </div>
      </header>
      <div className="match-context">
        <div>
          <strong>User-supplied · Unverified</strong>
          <p>
            These are research leads. Source roles may be outdated; founder
            labels reflect the supplied title only. Alumni labels do not
            establish a shared institution. All assignment email tests still go
            only to your own inbox.
          </p>
        </div>
      </div>
      <form
        className="contact-search"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(q);
          setPage(1);
        }}
      >
        <label>
          Search companies or people
          <input
            value={q}
            maxLength={120}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Company, name, role or email"
          />
        </label>
        <label>
          Listed role
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All POCs</option>
            <option value="FOUNDER">Founder titles in source</option>
          </select>
        </label>
        <button className="match-primary" type="submit">
          Search
        </button>
      </form>
      {result.loading && <p role="status">Loading your contacts…</p>}
      {result.error && (
        <div role="alert">
          <p>{result.error}</p>
          <button
            className="match-secondary"
            onClick={() => setRefresh((v) => v + 1)}
          >
            Try again
          </button>
        </div>
      )}
      {result.data && (
        <>
          <p className="contact-source">
            {result.data.dataset === "PUBLIC_SAMPLE"
              ? "Bundled public sample · 200 source-listed contacts are ready to explore. You can also import your own private list."
              : "Private import · Your imported list takes precedence over the bundled public sample."}
          </p>
          <p className="contact-summary">
            {result.data.companies} companies · {result.data.contacts} POCs ·{" "}
            {result.data.emailEntries} email entries. {result.data.total} match
            your filters.
          </p>
          {result.data.source ? (
            <p className="contact-source">
              Source: {result.data.source.name} · Imported{" "}
              {result.data.source.importedOn}. This is a conservative
              extraction; ambiguous or unsupported layouts are omitted.
            </p>
          ) : (
            <div className="match-context">
              <div>
                <strong>No private database imported yet</strong>
                <p>
                  Follow the Contacts import instructions in the README. The
                  public source includes the importer; your actual contact data
                  stays on this computer.
                </p>
              </div>
            </div>
          )}
          <div className="contact-grid">
            {result.data.items.map((row) => (
              <article
                className="contact-card"
                key={`${row.companyLinkedin}|${row.linkedin}`}
              >
                <p className="eyebrow">{row.company}</p>
                <h2>{row.person}</h2>
                <p>{row.role}</p>
                <span className="contact-badge">
                  Source-listed · Unverified
                </span>
                <ul aria-label="Listed emails">
                  {row.emails.map((email) => (
                    <li key={email}>
                      <code>{email}</code>
                    </li>
                  ))}
                </ul>
                {!row.emails.length && <p>No usable email extracted.</p>}
                <div className="contact-links">
                  <a
                    href={row.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    POC LinkedIn ↗
                  </a>
                  <a
                    href={row.companyLinkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Company LinkedIn ↗
                  </a>
                </div>
                <details>
                  <summary>Source and checks needed · Page {row.page}</summary>
                  <p>{row.notes}</p>
                </details>
              </article>
            ))}
          </div>
          {result.data.source && !result.data.items.length && (
            <p>
              No contacts match these filters. Try a shorter company or person
              name.
            </p>
          )}
          <nav className="contact-pagination" aria-label="Contact pages">
            <button
              className="match-secondary"
              disabled={page <= 1 || result.loading}
              onClick={() => setPage((v) => v - 1)}
            >
              Previous
            </button>
            <span>
              Page {page} of {Math.max(1, result.data.totalPages)}
            </span>
            <button
              className="match-secondary"
              disabled={page >= result.data.totalPages || result.loading}
              onClick={() => setPage((v) => v + 1)}
            >
              Next
            </button>
          </nav>
        </>
      )}
    </>
  );
}
