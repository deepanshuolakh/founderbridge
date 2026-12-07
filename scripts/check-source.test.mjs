import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkSource } from "./check-source.mjs";

function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), "proofr-source-check-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
  try {
    git("init", "-q");
    writeFileSync(join(root, ".gitignore"), ".env\n*.db\nnode_modules/\n");
    writeFileSync(join(root, "README.md"), "Public source\n");
    run(root, git);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("a cleaned working copy cannot hide a private setting in the staged archive", () => {
  fixture((root, git) => {
    const secret = "synthetic-private-mail-setting";
    writeFileSync(join(root, ".env"), `GMAIL_APP_PASSWORD="${secret}"\n`);
    writeFileSync(join(root, "README.md"), secret);
    git("add", "README.md");
    writeFileSync(join(root, "README.md"), "Cleaned working copy\n");
    const result = checkSource(root);
    assert.deepEqual(result.problems, ["README.md (staged copy): contains a private mailbox setting"]);
    assert.ok(!JSON.stringify(result).includes(secret));
  });
});

test("untracked credential material and a force-staged private environment are rejected", () => {
  fixture((root, git) => {
    writeFileSync(join(root, "leak.txt"), "-----BEGIN " + "PRIVATE KEY-----");
    writeFileSync(join(root, ".env"), "GMAIL_USER=synthetic@example.invalid\n");
    git("add", "-f", ".env");
    const result = checkSource(root);
    assert.ok(result.problems.includes(".env: private or generated file is included"));
    assert.ok(result.problems.includes("leak.txt (working copy): possible credential material"));
  });
});

test("safe source, ignored personal data and the blank environment template pass", () => {
  fixture((root, git) => {
    writeFileSync(join(root, ".env.example"), 'GMAIL_USER=""\nGMAIL_APP_PASSWORD=""\n');
    writeFileSync(join(root, ".env"), "GMAIL_USER=synthetic@example.invalid\n");
    writeFileSync(join(root, "private.db"), "not for publication");
    git("add", "README.md", ".gitignore", ".env.example");
    assert.deepEqual(checkSource(root), { files: 3, problems: [] });
  });
});


test("private contact libraries cannot be force-staged for publication", () => {
  fixture((root, git) => {
    mkdirSync(join(root, "web", "private"), { recursive: true });
    writeFileSync(join(root, "web", "private", "contacts.json"), '{"private":"fixture only"}');
    git("add", "-f", "web/private/contacts.json");
    assert.ok(checkSource(root).problems.includes("web/private/contacts.json: private or generated file is included"));
  });
});
