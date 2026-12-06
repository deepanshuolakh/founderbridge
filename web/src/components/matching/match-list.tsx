"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { matchResponseSchema } from "@/lib/matching/schema";
import { sectors } from "@/lib/startups/taxonomy";
import { dateLabel, MatchMethod, MatchPoints, ReasonList } from "./shared";
import { useResource } from "./use-resource";

export function MatchList() {
  const params = useSearchParams();
  const router = useRouter();
  const [refresh, setRefresh] = useState(0);
  const query = params.toString();
  const { data, loading, error } = useResource(
    `/api/matches${query ? `?${query}` : ""}`,
    matchResponseSchema,
    refresh,
  );
  function pageUrl(page: number) {
    const next = new URLSearchParams(query);
    next.set("page", String(page));
    return `/matches?${next}`;
  }
  return (
    <>
      <div className="matches-heading">
        <div>
          <p className="eyebrow">REAL PEOPLE. A REASON TO CONNECT.</p>
          <h1>
            Find your common ground<span>.</span>
          </h1>
          <p>
            Indian startup founders, ranked by the connections your saved
            background can support.
          </p>
        </div>
        <a className="match-secondary" href="/profile">
          Edit your background ↗
        </a>
      </div>
      {data && (
        <div className="match-context">
          {data.profile ? (
            <>
              <div>
                <strong>For {data.profile.name}</strong>
                <p>
                  {data.profile.targetRole} · Background revision{" "}
                  {data.profile.revision} · Saved{" "}
                  {dateLabel(data.profile.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefresh((value) => value + 1)}
              >
                Refresh matches ↻
              </button>
            </>
          ) : (
            <div>
              <strong>Start with your background</strong>
              <p>
                Explore the sourced catalog below.{" "}
                <a href="/profile">Save your background</a> to rank founders by
                supported common ground.
              </p>
            </div>
          )}
        </div>
      )}
      <form
        key={query}
        className="match-filters"
        aria-label="Filter founder matches"
        onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          const next = new URLSearchParams();
          for (const [key, value] of values)
            if (
              String(value).trim() &&
              !(key === "connection" && value === "all")
            )
              next.set(key, String(value).trim());
          router.push(`/matches${next.size ? `?${next}` : ""}`);
        }}
      >
        <div>
          <label htmlFor="match-search">Search people & companies</label>
          <input
            id="match-search"
            name="q"
            type="search"
            maxLength={100}
            defaultValue={params.get("q") ?? ""}
            placeholder="Founder, company or product…"
          />
        </div>
        <div>
          <label htmlFor="match-sector">Sector</label>
          <select
            id="match-sector"
            name="sector"
            defaultValue={params.get("sector") ?? ""}
          >
            <option value="">All sectors</option>
            {sectors.map((sector) => (
              <option key={sector}>{sector}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="match-city">Company city</label>
          <input
            id="match-city"
            name="city"
            maxLength={100}
            defaultValue={params.get("city") ?? ""}
            placeholder="Any city"
            list="match-cities"
          />
          <datalist id="match-cities">
            {data?.cities.map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
        </div>
        <button className="match-primary" type="submit">
          Apply filters
        </button>
        <div className="connection-filter">
          <label htmlFor="match-connection">Connection type</label>
          <select
            id="match-connection"
            name="connection"
            defaultValue={
              params.get("connection") ??
              (params.get("relevantOnly") === "true" ? "supported" : "all")
            }
          >
            <option value="all">All founders, including exploratory</option>
            <option value="supported">Any supported relevance</option>
            <option value="shared">Shared background only</option>
          </select>
        </div>
        <a className="clear-filters" href="/matches">
          Clear filters
        </a>
      </form>
      {loading ? (
        <div className="match-state" role="status">
          Finding supported connections…
        </div>
      ) : error ? (
        <div className="match-state" role="alert">
          <h2>We couldn’t load these matches</h2>
          <p>{error}</p>
          <button
            className="match-primary"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Try again
          </button>
          <a className="clear-filters" href="/matches">
            Reset filters
          </a>
        </div>
      ) : (
        data && (
          <>
            <div className="match-results-heading">
              <div>
                <h2>
                  {data.total} {data.total === 1 ? "founder" : "founders"}
                  {query ? " in this view" : " to explore"}
                </h2>
                <p>
                  {data.eligible} eligible in the catalog · {data.excluded}{" "}
                  withheld for source review
                </p>
                <p className="connection-counts" role="status">
                  In this view: {data.sharedConnections} shared background ·{" "}
                  {data.companyFits} company fit only · {data.exploratory}{" "}
                  exploratory
                </p>
              </div>
              <span>Points explain order, not hiring odds</span>
            </div>
            {data.profile && data.total > 0 && data.relevant === 0 && (
              <p className="match-notice">
                No supported overlap in this view. These founders are
                exploratory. Try other filters or add factual education,
                experience or interests to your background.
              </p>
            )}
            {data.profile &&
              data.total > 0 &&
              data.sharedConnections === 0 &&
              data.relevant > 0 && (
                <p className="match-notice">
                  This view has company fit, but no supported shared background.
                  Company fit does not establish a personal connection.
                </p>
              )}
            {data.items.length ? (
              <ol
                className="founder-results"
                start={(data.page - 1) * data.pageSize + 1}
              >
                {data.items.map((match, index) => (
                  <li className="founder-result" key={match.founder.id}>
                    <div className="founder-card-top">
                      <span className="founder-position">
                        {String(
                          (data.page - 1) * data.pageSize + index + 1,
                        ).padStart(2, "0")}
                      </span>
                      <div className="founder-monogram" aria-hidden="true">
                        {match.founder.name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((part) => part[0])
                          .join("")}
                      </div>
                      <div className="founder-name">
                        <h3>
                          <a
                            href={`/founders/${match.founder.id}${query ? `?${query}` : ""}`}
                          >
                            {match.founder.name}
                          </a>
                        </h3>
                        <p>
                          {match.founder.role} · {match.founder.company.name}
                        </p>
                      </div>
                      <MatchPoints match={match} />
                    </div>
                    <div className="company-labels">
                      <span>{match.founder.company.sector}</span>
                      <span>{match.founder.company.location}</span>
                    </div>
                    <p className="company-summary">
                      {match.founder.company.summary}
                    </p>
                    {data.profile ? (
                      <ReasonList reasons={match.reasons.slice(0, 3)} />
                    ) : (
                      <p className="match-no-overlap">
                        Add your background to see supported connections.
                      </p>
                    )}
                    {match.reasons.length > 3 && (
                      <p className="more-reasons">
                        +{match.reasons.length - 3} more reasons in the profile
                      </p>
                    )}
                    <div className="founder-card-footer">
                      <span>
                        Sources reviewed{" "}
                        {dateLabel(match.founder.sourceReviewedAt)}
                      </span>
                      <a
                        href={`/founders/${match.founder.id}${query ? `?${query}` : ""}`}
                      >
                        View background & evidence{" "}
                        <span aria-hidden="true">↗</span>
                      </a>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="match-state">
                <h2>No founders in this view</h2>
                <p>
                  Try another company city, clear your filters or show
                  exploratory founders.
                </p>
                <a
                  className="match-primary"
                  href={data.page > 1 ? pageUrl(1) : "/matches"}
                >
                  {data.page > 1 ? "Go to first page" : "Show all founders"}
                </a>
              </div>
            )}
            {data.totalPages > 1 && (
              <nav
                className="match-pagination"
                aria-label="Founder results pages"
              >
                {data.page > 1 ? (
                  <a href={pageUrl(data.page - 1)}>← Previous</a>
                ) : (
                  <span aria-disabled="true">← Previous</span>
                )}
                <span>
                  Page {data.page} of {data.totalPages}
                </span>
                {data.page < data.totalPages ? (
                  <a href={pageUrl(data.page + 1)}>Next →</a>
                ) : (
                  <span aria-disabled="true">Next →</span>
                )}
              </nav>
            )}
            <MatchMethod />
            <p className="matches-footnote">
              Uses your saved profile only. Company locations may be India
              offices. Hiring status, founder availability and work arrangements
              have not been verified.
            </p>
          </>
        )
      )}
    </>
  );
}
