import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, lstatSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";

export function checkSource(root) {
  const git = (args) => execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const paths = (args) => git(args).split("\0").filter(Boolean);
  const staged = new Set(paths(["ls-files", "--cached", "-z"]));
  const files = [...new Set(paths([
    "ls-files", "--cached", "--others", "--exclude-standard", "-z",
  ]))];
  const sensitiveValues = [];
  for (const location of [".env", ".env.local", "web/.env", "web/.env.local"]) {
    if (!existsSync(join(root, location))) continue;
    const content = readFileSync(join(root, location), "utf8");
    for (const line of content.split(/\r?\n/)) {
      const match = line.match(/^\s*(GMAIL_USER|GMAIL_APP_PASSWORD)\s*=\s*(.*?)\s*$/);
      if (!match) continue;
      const value = match[2].replace(/^["']|["']$/g, "");
      if (value.length >= 8) sensitiveValues.push(value);
      const compact = value.replace(/\s/g, "");
      if (match[1] === "GMAIL_APP_PASSWORD" && compact.length >= 8)
        sensitiveValues.push(compact);
    }
  }

  const problems = [];
  function inspect(file, content, version) {
    if (sensitiveValues.some((value) => content.includes(value)))
      problems.push(`${file} (${version}): contains a private mailbox setting`);
    if (
      /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(content) ||
      /\b(?:github_pat_[A-Za-z0-9_]{40,}|ghp_[A-Za-z0-9]{30,})\b/.test(content)
    ) problems.push(`${file} (${version}): possible credential material`);
  }
  for (const file of files) {
    const example = file.endsWith("/.env.example") || file === ".env.example";
    if (
      (!example && /(^|\/)\.env($|\.)/.test(file)) ||
      /(^|\/)(node_modules|\.next|artifacts|private|\.git)\//.test(file) ||
      /\.(db(?:-wal|-shm|-journal)?|pem|p12|pfx|key)$/i.test(file)
    ) {
      problems.push(`${file}: private or generated file is included`);
      continue;
    }
    if (existsSync(join(root, file))) {
      if (!lstatSync(join(root, file)).isFile())
        problems.push(`${file}: only regular source files may be packaged`);
      else inspect(file, readFileSync(join(root, file), "utf8"), "working copy");
    }
    // Commits and archives use the index, which can differ from the working
    // copy. A cleaned working file must not hide a secret still staged in Git.
    if (staged.has(file)) {
      try { inspect(file, git(["show", `:${file}`]), "staged copy"); }
      catch { problems.push(`${file}: staged content could not be inspected`); }
    }
  }
  if (!files.length) problems.push("No source files were found.");
  return { files: files.length, problems };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = checkSource(fileURLToPath(new URL("../", import.meta.url)));
    if (result.problems.length) {
      console.error(result.problems.join("\n"));
      process.exitCode = 1;
    } else {
      console.log(`Source check passed for ${result.files} files, including staged and working copies. Private mailbox settings, databases and generated files are excluded. This check does not publish anything.`);
    }
  } catch {
    console.error("Could not inspect source. Run this check inside the project's Git repository.");
    process.exitCode = 1;
  }
}
