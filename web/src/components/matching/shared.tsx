import type { MatchReason, RankedFounder } from "@/lib/matching/schema";

export const dateLabel = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export function MatchPoints({ match }: { match: RankedFounder }) {
  return (
    <div className={`match-points ${match.points ? "" : "exploratory"}`}>
      <strong>
        {match.points}
        <small> pts</small>
      </strong>
      <span>
        {match.sharedPoints
          ? "Shared background"
          : match.fitPoints
            ? "Company fit"
            : "Exploratory"}
      </span>
    </div>
  );
}
export function ReasonList({
  reasons,
  detailed = false,
}: {
  reasons: MatchReason[];
  detailed?: boolean;
}) {
  if (!reasons.length)
    return (
      <p className="match-no-overlap">
        No supported overlap with your saved background. Explore this founder
        without assuming a personal connection.
      </p>
    );
  return (
    <ul className={`match-reasons ${detailed ? "detailed-reasons" : ""}`}>
      {reasons.map((reason) => (
        <li key={reason.category}>
          <div>
            <span
              className={`reason-kind ${reason.group === "COMPANY_FIT" ? "company-fit" : ""}`}
            >
              {reason.group === "SHARED_BACKGROUND"
                ? "Shared background"
                : "Company fit"}
            </span>
            <strong>{reason.title}</strong>
            <span className="reason-points">+{reason.points}</span>
          </div>
          {detailed ? (
            <>
              <p>{reason.explanation}</p>
              {reason.evidence.map((source, index) => (
                <a
                  key={`${source.url}-${index}`}
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Evidence ↗{" "}
                  <span>Reviewed {dateLabel(source.reviewedAt)}</span>
                </a>
              ))}
            </>
          ) : (
            <p>
              {reason.userFact}
              {reason.userFact !== reason.catalogFact
                ? ` → ${reason.catalogFact}`
                : ""}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
export function MatchMethod() {
  return (
    <details className="match-method">
      <summary>How ranking works</summary>
      <p>
        Rules add up to 100 points: shared institution 36, previous organisation
        28, personal interest 16, company topic 10, preferred sector 7 and
        preferred city 3. Each category counts once. Ties use shared-background
        points, then name and ID.
      </p>
      <p>
        Points explain ordering; they are not a hiring probability. Company
        topics and sectors are editorial classifications. Your target role and
        work preference are context only: hiring needs and work arrangements are
        unknown. Missing facts score zero, and source reviews must be within 90
        days. Company-fit reasons require a source for the product or India
        location being cited. Only explicit aliases are recognised.
      </p>
    </details>
  );
}
