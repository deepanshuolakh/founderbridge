// Exact, explicit aliases only. Similar-looking institutions and companies must
// not become an invented shared connection. User-entered wording is preserved.
export function normalise(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}
function aliases(groups: string[][]) {
  return new Map(
    groups.flatMap(([canonical, ...alternatives]) =>
      [canonical, ...alternatives].map(
        (value) => [normalise(value), normalise(canonical)] as const,
      ),
    ),
  );
}
const institutions = aliases([
  ["IIT Delhi", "Indian Institute of Technology Delhi", "IITD", "IIT-D"],
  ["IIT Bombay", "Indian Institute of Technology Bombay", "IITB", "IIT-B"],
  ["IIT Madras", "Indian Institute of Technology Madras", "IITM", "IIT-M"],
  ["IIT Kharagpur", "Indian Institute of Technology Kharagpur", "IIT KGP"],
  ["Indian School of Business", "ISB"],
  ["IIT Kanpur", "Indian Institute of Technology Kanpur"],
  ["BITS Pilani", "Birla Institute of Technology and Science Pilani"],
  [
    "UC Berkeley",
    "University of California Berkeley",
    "University of California, Berkeley",
  ],
]);
const organisations = aliases([
  ["Microsoft", "MSFT"],
  ["Tata 1mg", "1mg"],
]);
const topics = aliases([
  ["AI", "Artificial intelligence"],
  ["API", "APIs"],
  ["Developer tools", "Devtools", "Developer tooling"],
  ["Open source", "Open-source software"],
  ["ERP", "Enterprise resource planning"],
  ["SaaS", "Software as a service"],
  ["HR", "Human resources"],
  ["Stand-up comedy", "Standup comedy"],
  ["Making games", "Game development", "Game dev"],
]);
const cities = aliases([
  ["Bengaluru", "Bangalore"],
  ["Gurugram", "Gurgaon"],
]);
export const institutionKey = (value: string) =>
  institutions.get(normalise(value)) ?? normalise(value);
export const organisationKey = (value: string) =>
  organisations.get(normalise(value)) ?? normalise(value);
export const topicKey = (value: string) =>
  topics.get(normalise(value)) ?? normalise(value);
export const cityKey = (value: string) =>
  cities.get(normalise(value)) ?? normalise(value);
