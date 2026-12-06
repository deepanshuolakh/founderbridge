import { loadStartupDataset } from "../src/lib/startups/dataset";
import { assessCatalog } from "../src/lib/startups/quality";

const report = assessCatalog(await loadStartupDataset());
console.log(
  `Source snapshot: ${report.companies} companies | ${report.founders} founders | ${report.typedFacts} typed facts`,
);
console.log(
  `Official product-page corroboration: ${report.corroboratedProducts}/${report.companies} (not blanket verification of all fields)`,
);
console.log(
  `Founders with known education: ${report.educationKnown}; employment: ${report.employmentKnown}; interests: ${report.interestsKnown}`,
);
console.table(
  Object.entries(report.cities).map(([city, companies]) => ({
    city,
    companies,
  })),
);
console.table(
  Object.entries(report.sectors).map(([sector, companies]) => ({
    sector,
    companies,
  })),
);
console.table(report.warnings);
console.log(
  "Unknown fields are not invented. Review holds are excluded from recommendation queries. This report evaluates evidence coverage, not factual truth or hiring availability.",
);
