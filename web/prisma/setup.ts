import { prepareEnvironment } from "../src/lib/setup/environment";
const result = await prepareEnvironment(process.cwd());
console.log(
  result.created
    ? "Created a private .env from the blank example."
    : "Kept your existing private .env unchanged.",
);
