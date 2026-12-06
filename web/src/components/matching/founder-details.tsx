"use client";
import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { founderResponseSchema } from "@/lib/matching/schema";
import { dateLabel, MatchMethod, MatchPoints, ReasonList } from "./shared";
import { CreateDraft } from "../drafts/create-draft";
import { useResource } from "./use-resource";

const groups = [
  {
    kind: "EDUCATION",
    label: "Education",
    empty: "No education is published in our reviewed sources.",
  },
  {
    kind: "EMPLOYMENT",
    label: "Past organisations",
    empty: "No previous organisations are published in our reviewed sources.",
  },
  {
    kind: "INTEREST",
    label: "Personal interests",
    empty: "No personal interests are published in our reviewed sources.",
  },
  { kind: "FOUNDED_COMPANY", label: "Previously founded" },
  { kind: "PROJECT", label: "Projects" },
  { kind: "RESEARCH", label: "Research" },
];
export function FounderDetails() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const [refresh, setRefresh] = useState(0);
  const { data, loading, error, status } = useResource(
    `/api/founders/${encodeURIComponent(id)}`,
    founderResponseSchema,
    refresh,
  );
  const query = params.toString();
  const back = `/matches${query ? `?${query}` : ""}`;
  return (
    <>
      <a className="back-to-matches" href={back}>
        ← Back to founders
      </a>
      {loading ? (
        <div className="match-state" role="status">
          Loading founder background…
        </div>
      ) : error || !data ? (
        <div className="match-state" role="alert">
          <h1>
            {status === 404
              ? "Founder unavailable"
              : "We couldn’t load this founder"}
          </h1>
          <p>{error}</p>
          {status !== 404 && (
            <button
              className="match-primary"
              onClick={() => setRefresh((value) => value + 1)}
            >
              Try again
            </button>
          )}
          <a className="clear-filters" href={back}>
            Explore other founders
          </a>
        </div>
      ) : (
        <>
          <header className="founder-detail-heading">
            <div>
              <p className="eyebrow">A BACKGROUND BEHIND EVERY INTRODUCTION</p>
              <h1>{data.match.founder.name}</h1>
              <p>
                {data.match.founder.role} · {data.match.founder.company.name}
              </p>
            </div>
            <MatchPoints match={data.match} />
          </header>
          <div className="founder-detail-layout">
            <div>
              <section className="detail-card">
                <h2>The person</h2>
                <p className="founder-bio">
                  {data.match.founder.bio ||
                    "A detailed biography is not available in our reviewed sources."}
                </p>
                <a
                  className="source-link"
                  href={data.match.founder.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Founder source ↗{" "}
                  <span>
                    Reviewed {dateLabel(data.match.founder.sourceReviewedAt)}
                  </span>
                </a>
                {data.match.founder.sourceNotes && (
                  <p className="source-note">
                    {data.match.founder.sourceNotes}
                  </p>
                )}
              </section>
              <section className="detail-card">
                <h2>Background & experience</h2>
                <p className="detail-intro">
                  Only published facts are shown. Unknown degrees, dates and job
                  titles are left unknown.
                </p>
                {groups.map((group) => {
                  const facts = data.match.founder.facts.filter(
                    (fact) => fact.kind === group.kind,
                  );
                  if (!facts.length && !group.empty) return null;
                  return (
                    <div className="background-group" key={group.kind}>
                      <h3>{group.label}</h3>
                      {facts.length ? (
                        <ul>
                          {facts.map((fact) => (
                            <li key={fact.id}>
                              <strong>{fact.value}</strong>
                              <p>{fact.detail}</p>
                              <a
                                className="source-link"
                                href={fact.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Source ↗{" "}
                                <span>
                                  Reviewed {dateLabel(fact.sourceReviewedAt)}
                                </span>
                              </a>
                              {!fact.fresh && (
                                <p className="stale-fact">
                                  Needs a new review; excluded from ranking.
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="unknown-fact">{group.empty}</p>
                      )}
                    </div>
                  );
                })}
              </section>
              <section className="detail-card">
                <h2>Evidence register</h2>
                <p className="detail-intro">
                  Source links support the record; a review date is when we
                  checked the page, not a guarantee that every detail is still
                  current.
                </p>
                {data.match.founder.sources.length ? (
                  <ul className="source-register">
                    {data.match.founder.sources.map((source, index) => (
                      <li key={`${source.url}-${index}`}>
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Founder source {index + 1} ↗
                        </a>
                        <span>Reviewed {dateLabel(source.reviewedAt)}</span>
                        <p>{source.note}</p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="unknown-fact">
                    The primary founder source is linked above.
                  </p>
                )}
              </section>
            </div>
            <aside className="founder-detail-aside">
              <CreateDraft
                founderId={data.match.founder.id}
                profileRevision={data.profile?.revision ?? null}
                onRefresh={() => setRefresh((value) => value + 1)}
              />
              <p className="draft-field-hint">
                <a href={`/drafts?founderId=${data.match.founder.id}`}>
                  View saved drafts for this founder ↗
                </a>
              </p>
              <section className="detail-card relevance-card">
                <p className="eyebrow">WHY THIS PERSON</p>
                <h2>
                  {data.profile
                    ? `Common ground with ${data.profile.name}`
                    : "Add your story"}
                </h2>
                {data.profile ? (
                  <>
                    <p className="detail-intro">
                      {data.match.sharedPoints} shared-background points +{" "}
                      {data.match.fitPoints} company-fit points. Based on
                      background revision {data.profile.revision}.
                    </p>
                    <ReasonList reasons={data.match.reasons} detailed />
                  </>
                ) : (
                  <p className="detail-intro">
                    Save your background to see evidence-backed connections with
                    this founder.
                  </p>
                )}
                <a className="match-secondary" href="/profile">
                  Edit your background ↗
                </a>
              </section>
              <section className="detail-card company-detail">
                <p className="eyebrow">THE COMPANY</p>
                <h2>{data.match.founder.company.name}</h2>
                <div className="company-labels">
                  <span>{data.match.founder.company.sector}</span>
                  <span>{data.match.founder.company.location}</span>
                </div>
                <p>{data.match.founder.company.summary}</p>
                <a
                  className="source-link"
                  href={data.match.founder.company.website}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Company website ↗
                </a>
                <h3>Why it is in our catalog</h3>
                <p>{data.match.founder.company.selectionReason}</p>
                <span className="editorial-note">
                  Editorial selection, not a hiring recommendation.
                </span>
                {data.match.founder.company.sourceNotes && (
                  <p className="source-note">
                    {data.match.founder.company.sourceNotes}
                  </p>
                )}
                <h3>Company evidence</h3>
                <ul className="source-register">
                  {(data.match.founder.company.sources.length
                    ? data.match.founder.company.sources
                    : [
                        {
                          url: data.match.founder.company.sourceUrl,
                          reviewedAt:
                            data.match.founder.company.sourceReviewedAt,
                          note: "Primary company source.",
                        },
                      ]
                  ).map((source, index) => (
                    <li key={`${source.url}-${index}`}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Company source {index + 1} ↗
                      </a>
                      <span>Reviewed {dateLabel(source.reviewedAt)}</span>
                      <p>{source.note}</p>
                    </li>
                  ))}
                </ul>
              </section>
            </aside>
          </div>
          <MatchMethod />
          <p className="matches-footnote">
            Hiring needs and work arrangements are unknown. Drafts use saved
            evidence and remain editable. Test sends go only to your own
            configured inbox and appear in the outreach tracker.
          </p>
        </>
      )}
    </>
  );
}
