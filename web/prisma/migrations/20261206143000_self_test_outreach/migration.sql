CREATE TABLE "SendAttempt" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "draftId" TEXT NOT NULL,
  "draftRevision" INTEGER NOT NULL CHECK ("draftRevision" > 0),
  "dispatchKey" TEXT,
  "founderName" TEXT NOT NULL,
  "companyName" TEXT NOT NULL,
  "sender" TEXT NOT NULL,
  "recipient" TEXT NOT NULL CHECK ("recipient" = "sender"),
  "subject" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "contextHash" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'SENDING' CHECK ("status" IN ('SENDING','ACCEPTED','FAILED','UNKNOWN')),
  "errorCode" TEXT,
  "outcome" TEXT NOT NULL DEFAULT 'NOT_RECORDED' CHECK ("outcome" IN ('NOT_RECORDED','INBOX_CONFIRMED','NOT_RECEIVED','BOUNCED')),
  "notes" TEXT NOT NULL DEFAULT '',
  "revision" INTEGER NOT NULL DEFAULT 1 CHECK ("revision" > 0),
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  "finishedAt" DATETIME,
  CONSTRAINT "SendAttempt_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "EmailDraft" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "SendAttempt_dispatch_check" CHECK (
    ("status" = 'FAILED' AND "dispatchKey" IS NULL) OR
    ("status" != 'FAILED' AND "dispatchKey" IS NOT NULL AND "dispatchKey" = "draftId" || ':' || "draftRevision")
  )
);
CREATE UNIQUE INDEX "SendAttempt_dispatchKey_key" ON "SendAttempt"("dispatchKey");
CREATE UNIQUE INDEX "SendAttempt_messageId_key" ON "SendAttempt"("messageId");
CREATE INDEX "SendAttempt_draftId_createdAt_idx" ON "SendAttempt"("draftId", "createdAt");
CREATE INDEX "SendAttempt_createdAt_idx" ON "SendAttempt"("createdAt");

CREATE TABLE "OutreachEvent" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "attemptId" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('REVIEWED','SMTP_ACCEPTED','SMTP_FAILED','SMTP_UNKNOWN','USER_UPDATE')),
  "outcome" TEXT CHECK ("outcome" IS NULL OR "outcome" IN ('NOT_RECORDED','INBOX_CONFIRMED','NOT_RECEIVED','BOUNCED')),
  "notes" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OutreachEvent_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "SendAttempt" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "OutreachEvent_attemptId_createdAt_idx" ON "OutreachEvent"("attemptId", "createdAt");
