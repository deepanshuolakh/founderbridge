export const INTERRUPTED_AFTER_MS = 120000;

export function isInterruptedSend(
  row: { status: string; createdAt: Date },
  now: Date,
) {
  return (
    row.status === "SENDING" &&
    now.getTime() - row.createdAt.getTime() >= INTERRUPTED_AFTER_MS
  );
}
