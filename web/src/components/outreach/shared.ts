import type { SendAttempt } from "@/lib/outreach/schema";
export const statusLabels: Record<SendAttempt["status"], string> = {
  SENDING: "Sending test",
  ACCEPTED: "Accepted by Gmail",
  FAILED: "Test failed",
  UNKNOWN: "Send result uncertain",
};
export const outcomeLabels: Record<SendAttempt["outcome"], string> = {
  NOT_RECORDED: "Inbox not checked",
  INBOX_CONFIRMED: "Inbox receipt confirmed by you",
  NOT_RECEIVED: "Not received when checked",
  BOUNCED: "Bounce reported by you",
};
export function attemptMessage(
  attempt: Pick<SendAttempt, "status" | "errorCode">,
) {
  if (attempt.status === "ACCEPTED")
    return "Gmail accepted this test. Check your inbox and spam folder, then record what you found. SMTP acceptance does not prove inbox delivery.";
  if (attempt.status === "SENDING")
    return "The test is in progress. Refresh the tracker to check its result. Retrying the same request will not send it again.";
  if (attempt.status === "UNKNOWN")
    return "The result is uncertain. Check Gmail inbox, spam and Sent before doing anything else. Automatic resending is blocked for this draft revision.";
  return attempt.errorCode === "AUTH_FAILED"
    ? "Gmail authentication failed. Check your address and app password in the private setup, then restart the app before a new test."
    : "The test was rejected before a confirmed send. Check your setup before explicitly trying a new test.";
}
