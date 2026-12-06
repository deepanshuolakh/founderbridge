"use client";
/* eslint-disable @next/next/no-html-link-for-pages */
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { outreachListSchema } from "@/lib/outreach/schema";
import { useResource } from "../matching/use-resource";
import { dateLabel } from "../matching/shared";
import { statusLabels, outcomeLabels } from "./shared";
export function OutreachList() {
  const params = useSearchParams(),
    query = params.toString();
  const [refresh, setRefresh] = useState(0);
  const { data, loading, error } = useResource(
    `/api/outreach${query ? `?${query}` : ""}`,
    outreachListSchema,
    refresh,
  );
  function pageUrl(page: number) {
    const p = new URLSearchParams(query);
    p.set("page", String(page));
    return `/outreach?${p}`;
  }
  return (
    <>
      <div className="matches-heading">
        <div>
          <p className="eyebrow">EVERY TEST, WITH A CLEAR RECORD</p>
          <h1>
            Your outreach tracker<span>.</span>
          </h1>
          <p>
            Track self-tests, inbox checks and notes. No founder has been
            contacted by these tests.
          </p>
        </div>
        <a className="match-secondary" href="/drafts">
          Review saved drafts ↗
        </a>
      </div>
      <form className="outreach-filters" action="/outreach">
        {params.get("draftId") && (
          <input type="hidden" name="draftId" value={params.get("draftId")!} />
        )}
        <label>
          Test status{" "}
          <select name="status" defaultValue={params.get("status") ?? ""}>
            <option value="">All tests</option>
            {Object.entries(statusLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button className="match-secondary" type="submit">
          Apply filter
        </button>
        <a href="/outreach">Show all tests</a>
      </form>
      <button
        type="button"
        className="draft-text-button"
        onClick={() => setRefresh((v) => v + 1)}
      >
        Refresh tracker ↻
      </button>
      {loading ? (
        <div className="match-state" role="status">
          Loading test history…
        </div>
      ) : error ? (
        <div className="match-state" role="alert">
          <h2>Couldn’t load the tracker</h2>
          <p>{error}</p>
          <a href="/outreach">Reset filters</a>
        </div>
      ) : (
        data && (
          <>
            <p className="draft-list-count">
              {data.total} test {data.total === 1 ? "record" : "records"} in
              this view · Delivery outcomes are recorded by you
            </p>
            {data.items.length ? (
              <ul className="saved-drafts outreach-records">
                {data.items.map((item) => (
                  <li key={item.id}>
                    <div>
                      <span
                        className={`test-status test-${item.status.toLowerCase()}`}
                      >
                        {statusLabels[item.status]}
                      </span>
                      <h2>
                        <a href={`/outreach/${item.id}`}>
                          {item.founderName} · {item.companyName}
                        </a>
                      </h2>
                      <p>{item.subject}</p>
                      <p>
                        Test inbox: {item.recipient} · Draft revision{" "}
                        {item.draftRevision}
                      </p>
                      <p>
                        {outcomeLabels[item.outcome]} ·{" "}
                        {dateLabel(item.createdAt)}
                      </p>
                    </div>
                    <a
                      className="match-secondary"
                      href={`/outreach/${item.id}`}
                    >
                      Review test ↗
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="match-state">
                <h2>No tests in this view</h2>
                <p>Review a saved draft and send a test to your own inbox.</p>
                <a
                  className="match-primary"
                  href={data.page > 1 ? pageUrl(1) : "/drafts"}
                >
                  {data.page > 1 ? "Go to first page" : "Open saved drafts"}
                </a>
              </div>
            )}
            {data.totalPages > 1 && (
              <nav className="match-pagination" aria-label="Test history pages">
                {data.page > 1 ? (
                  <a href={pageUrl(data.page - 1)}>← Previous</a>
                ) : (
                  <span>← Previous</span>
                )}
                <span>
                  Page {data.page} of {data.totalPages}
                </span>
                {data.page < data.totalPages ? (
                  <a href={pageUrl(data.page + 1)}>Next →</a>
                ) : (
                  <span>Next →</span>
                )}
              </nav>
            )}
          </>
        )
      )}
    </>
  );
}
