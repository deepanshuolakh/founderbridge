import { z } from "zod";
import type { SendingStatus } from "./schema";

export class MailSetupError extends Error {}
export type GmailConfig = { user: string; password: string };
export function readGmailConfig(
  env: Record<string, string | undefined> = process.env,
): GmailConfig {
  const user = z
    .email()
    .max(254)
    .safeParse(env.GMAIL_USER?.trim().toLowerCase());
  const password = (env.GMAIL_APP_PASSWORD ?? "").replace(/\s/g, "");
  if (!user.success)
    throw new MailSetupError(
      "Add your single Gmail address as GMAIL_USER in the private .env file, then restart the app.",
    );
  if (!/^[a-zA-Z0-9]{16}$/.test(password))
    throw new MailSetupError(
      "GMAIL_APP_PASSWORD must be a 16-character Google app password. Save it privately in .env and restart the app. Do not use your normal account password.",
    );
  return { user: user.data, password };
}
export function sendingStatus(
  env: Record<string, string | undefined> = process.env,
): SendingStatus {
  try {
    const config = readGmailConfig(env);
    return {
      configured: true,
      recipient: config.user,
      message:
        "Gmail is configured. Authentication and delivery are checked when you send a test.",
    };
  } catch (error) {
    return {
      configured: false,
      recipient: null,
      message:
        error instanceof MailSetupError
          ? error.message
          : "Complete the private Gmail setup, then restart the app.",
    };
  }
}
