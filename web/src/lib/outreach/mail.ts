import nodemailer from "nodemailer";
import type { SendAttempt } from "../../generated/prisma/client";
import type { GmailConfig } from "./config";

export type MailResult = {
  status: "ACCEPTED" | "FAILED" | "UNKNOWN";
  errorCode: string | null;
};
export type MailSender = (
  attempt: SendAttempt,
  config: GmailConfig,
) => Promise<MailResult>;
export function createGmailTransport(config: GmailConfig) {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: config.user, pass: config.password },
    tls: { rejectUnauthorized: true, minVersion: "TLSv1.2" },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
    dnsTimeout: 5000,
    disableFileAccess: true,
    disableUrlAccess: true,
    logger: false,
    debug: false,
    maxRecipients: 1,
  });
}
export function selfTestMessage(attempt: SendAttempt, config: GmailConfig) {
  if (attempt.sender !== config.user || attempt.recipient !== config.user)
    throw new Error("SELF_ONLY_POLICY");
  return {
    from: { name: "Proofr self-test", address: config.user },
    to: [{ address: config.user }],
    replyTo: { address: config.user },
    envelope: { from: config.user, to: [config.user] },
    subject: attempt.subject,
    text: attempt.body,
    messageId: attempt.messageId,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}
// Do not log provider errors: they may contain addresses, message text or credentials.
export function classifyMailError(error: unknown): MailResult {
  const e =
    error && typeof error === "object"
      ? (error as { code?: string; responseCode?: number })
      : {};
  if (e.code === "EAUTH") return { status: "FAILED", errorCode: "AUTH_FAILED" };
  if (
    [
      "EDNS",
      "ECONNECTION",
      "ETLS",
      "EENVELOPE",
      "EMESSAGE",
      "EMAXRECIPIENTS",
    ].includes(e.code ?? "") ||
    (typeof e.responseCode === "number" &&
      e.responseCode >= 400 &&
      e.responseCode < 600)
  )
    return { status: "FAILED", errorCode: "SMTP_REJECTED" };
  // A disconnect after DATA may happen after Gmail accepted the message.
  return { status: "UNKNOWN", errorCode: "DELIVERY_UNCERTAIN" };
}
export const sendGmailTest: MailSender = async (attempt, config) => {
  const message = selfTestMessage(attempt, config);
  const transporter = createGmailTransport(config);
  try {
    const result = await transporter.sendMail(message);
    if (
      result.accepted?.some(
        (address) => String(address).toLowerCase() === config.user,
      ) &&
      !result.rejected?.length
    )
      return { status: "ACCEPTED", errorCode: null };
    return result.rejected?.length && !result.accepted?.length
      ? { status: "FAILED", errorCode: "RECIPIENT_REJECTED" }
      : { status: "UNKNOWN", errorCode: "DELIVERY_UNCERTAIN" };
  } catch (error) {
    return classifyMailError(error);
  } finally {
    transporter.close();
  }
};
