import { readFile, stat } from "node:fs/promises";
import { importContacts } from "../src/lib/contacts/store";
import { queryContacts } from "../src/lib/contacts/schema";
const path = process.argv[2];
if (!path) {
  console.error(
    "Usage: npm run contacts:import -- /absolute/path/contacts.json",
  );
  process.exitCode = 1;
} else
  try {
    if ((await stat(path)).size > 8 * 1024 * 1024) throw new Error();
    const file = await importContacts(JSON.parse(await readFile(path, "utf8")));
    const result = queryContacts(file, {});
    console.log(
      JSON.stringify({
        companies: result.companies,
        contacts: result.contacts,
        emailEntries: result.emailEntries,
        status: result.status,
      }),
    );
  } catch {
    console.error(
      "Import rejected. Supply a valid bounded contact JSON; the previous library is preserved. No contact values were logged.",
    );
    process.exitCode = 1;
  }
