import { estimateResearchCost } from "../src/lib/email/cost";
console.table(
  [2, 3, 5].map((minutes) => {
    const result = estimateResearchCost(1000, minutes, 300);
    return {
      founders: result.founders,
      minutesPerFounder: result.minutesPerFounder,
      labourHours: result.labourHours,
      labourCostInr: result.labourCostInr,
      incrementalApiFeesInr: result.incrementalApiFeesInr,
    };
  }),
);
console.log(
  "Illustrative assumptions: 1,000 founders, 2–5 research minutes each, ₹300/hour labour. Not measured throughput. Local DNS and public-source research have no paid API fee; discovery yield and mailbox deliverability are not guaranteed. Hardware/electricity excluded.",
);
