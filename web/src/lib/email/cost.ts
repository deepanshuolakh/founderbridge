/** Scenario estimate, not a measured throughput claim or paid-provider quote. */
export function estimateResearchCost(
  founders: number,
  minutesPerFounder: number,
  hourlyRateInr: number,
) {
  if (
    ![founders, minutesPerFounder, hourlyRateInr].every(Number.isFinite) ||
    !Number.isInteger(founders) ||
    founders < 1 ||
    minutesPerFounder < 0 ||
    hourlyRateInr < 0
  )
    throw new Error(
      "Use a positive integer founder count and nonnegative finite effort/rate assumptions",
    );
  const labourHours = (founders * minutesPerFounder) / 60;
  return {
    founders,
    minutesPerFounder,
    hourlyRateInr,
    labourHours: Math.round(labourHours * 100) / 100,
    labourCostInr: Math.round(labourHours * hourlyRateInr),
    incrementalApiFeesInr: 0,
    limits:
      "Public-source research and local DNS only. Excludes hardware, electricity and any paid services. Does not guarantee an address is found or a mailbox verified.",
  };
}
