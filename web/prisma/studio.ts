import "dotenv/config";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { appRoot, getDatabaseUrl } from "../src/lib/db/config";

// Prisma 7.10 Studio splits protocols on ://. Its file:/// URL requirement
// differs from the file:/ path accepted by migrations and the SQLite adapter.
const studioUrl = pathToFileURL(getDatabaseUrl().slice(5)).href;
const child = spawn(
  process.execPath,
  [
    resolve(appRoot, "node_modules/prisma/build/index.js"),
    "studio",
    "--url",
    studioUrl,
    "--port",
    "5555",
    "--browser",
    "none",
    ...process.argv.slice(2),
  ],
  { stdio: "inherit" },
);

child.on("error", (error) => {
  console.error("Could not start Prisma Studio:", error);
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal === "SIGINT" ? 0 : 1);
});
process.once("SIGINT", () => child.kill("SIGINT"));
process.once("SIGTERM", () => child.kill("SIGTERM"));
