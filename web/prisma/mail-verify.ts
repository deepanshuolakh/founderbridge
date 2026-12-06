import "dotenv/config";
import { readGmailConfig, MailSetupError } from "../src/lib/outreach/config";
import { createGmailTransport } from "../src/lib/outreach/mail";
let transport: ReturnType<typeof createGmailTransport> | undefined;
try {
  transport = createGmailTransport(readGmailConfig());
  await transport.verify();
  console.log(
    "Gmail SMTP authentication passed. No email was sent. Inbox delivery still needs a reviewed self-test.",
  );
} catch (error) {
  console.error(
    error instanceof MailSetupError
      ? error.message
      : "Gmail SMTP authentication failed. Check network access, 2-Step Verification and the app password. No email was sent.",
  );
  process.exitCode = 1;
} finally {
  transport?.close();
}
