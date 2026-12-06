import { spawn } from "node:child_process";
const child = spawn("ollama", ["serve"], {
  stdio: "inherit",
  env: { ...process.env, OLLAMA_HOST: "127.0.0.1:11434", OLLAMA_NO_CLOUD: "1" },
});
child.on("error", () => {
  console.error(
    "Ollama is not installed. Install it, then run npm run ai:serve.",
  );
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
process.once("SIGINT", () => child.kill("SIGINT"));
process.once("SIGTERM", () => child.kill("SIGTERM"));
