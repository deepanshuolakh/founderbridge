"use client";
import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { draftListSchema } from "@/lib/drafts/schema";
import { useResource } from "../matching/use-resource";
import { dateLabel } from "../matching/shared";
export function DraftList() {
  const params = useSearchParams(),
    query = params.toString();
  const [refresh, setRefresh] = useState(0);
  const { data, error, loading } = useResource(
    `/api/drafts${query ? `?${query}` : ""}`,
    draftListSchema,
    refresh,
  );
  function url(page: number) {
    const next = new URLSearchParams(query);
    next.set("page", String(page));
    return `/drafts?${next}`;
  }
  return (
    <>
      <div className="matches-heading">
        <div>
          <p className="eyebrow">THOUGHTFUL WORDS, READY FOR YOUR REVIEW</p>
          <h1>
            Your saved drafts<span>.</span>
          </h1>
          <p>
            Every generation is saved separately, with the background and
            evidence behind it.
          </p>
        </div>
        <a className="match-secondary" href="/matches">
          Find a founder ↗
        </a>
      </div>
      {params.get("founderId") && (
        <p className="draft-field-hint">
          Showing drafts for one founder.{" "}
          <Link href="/drafts">Show all drafts</Link>
        </p>
      )}
      {loading ? (
        <div className="match-state" role="status">
          Loading saved drafts…
        </div>
      ) : error ? (
        <div className="match-state" role="alert">
          <h2>We couldn’t load your drafts</h2>
          <p>{error}</p>
          <button
            className="match-primary"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Try again
          </button>
          <Link className="clear-filters" href="/drafts">
            Reset filters
          </Link>
        </div>
      ) : (
        data && (
          <>
            <p className="draft-list-count" role="status">
              {data.total} saved {data.total === 1 ? "draft" : "drafts"} · Draft
              versions · Self-tests tracked separately
            </p>
            {data.items.length ? (
              <ul className="saved-drafts">
                {data.items.map((draft) => (
                  <li key={draft.id}>
                    <div>
                      <span className="draft-unsent">Saved draft version</span>
                      <h2>
                        <a href={`/drafts/${draft.id}`}>{draft.subject}</a>
                      </h2>
                      <p>
                        {draft.founderName} · {draft.companyName}
                      </p>
                      <span className="draft-field-hint">
                        Saved {dateLabel(draft.updatedAt)} ·{" "}
                        {draft.edited ? "Edited by you" : "Original suggestion"}{" "}
                        · {draft.tone === "WARM" ? "Warm" : "Professional"}
                      </span>
                      {draft.contextStatus !== "CURRENT" && (
                        <p className="draft-list-stale">
                          Background or evidence needs another review.
                        </p>
                      )}
                    </div>
                    <a className="match-secondary" href={`/drafts/${draft.id}`}>
                      Review draft ↗
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="match-state">
                <h2>No saved drafts in this view</h2>
                <p>Open a founder profile and create a personalised draft.</p>
                <a
                  className="match-primary"
                  href={data.page > 1 ? url(1) : "/matches"}
                >
                  {data.page > 1 ? "Go to first page" : "Explore founders"}
                </a>
              </div>
            )}
            {data.totalPages > 1 && (
              <nav className="match-pagination" aria-label="Draft pages">
                {data.page > 1 ? (
                  <a href={url(data.page - 1)}>← Previous</a>
                ) : (
                  <span aria-disabled="true">← Previous</span>
                )}
                <span>
                  Page {data.page} of {data.totalPages}
                </span>
                {data.page < data.totalPages ? (
                  <a href={url(data.page + 1)}>Next →</a>
                ) : (
                  <span aria-disabled="true">Next →</span>
                )}
              </nav>
            )}
          </>
        )
      )}
    </>
  );
}
