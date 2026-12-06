-- CreateTable
CREATE TABLE "EmailDraft" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "founderId" TEXT NOT NULL,
    "profileId" TEXT NOT NULL CHECK ("profileId" = 'local'),
    "profileRevision" INTEGER NOT NULL CHECK ("profileRevision" > 0),
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "generatedSubject" TEXT NOT NULL,
    "generatedBody" TEXT NOT NULL,
    "tone" TEXT NOT NULL CHECK ("tone" IN ('PROFESSIONAL', 'WARM')),
    "generator" TEXT NOT NULL CHECK ("generator" IN ('EVIDENCE_TEMPLATE', 'OLLAMA_PLAN')),
    "generatorVersion" TEXT NOT NULL,
    "model" TEXT,
    "modelDigest" TEXT,
    "contextHash" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1 CHECK ("revision" > 0),
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmailDraft_founderId_fkey" FOREIGN KEY ("founderId") REFERENCES "Founder" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "EmailDraft_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "EmailDraft_founderId_createdAt_idx" ON "EmailDraft"("founderId", "createdAt");

-- CreateIndex
CREATE INDEX "EmailDraft_profileId_updatedAt_idx" ON "EmailDraft"("profileId", "updatedAt");
