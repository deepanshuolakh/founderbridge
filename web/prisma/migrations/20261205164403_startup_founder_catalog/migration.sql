-- CreateTable
CREATE TABLE "Startup" (
    "slug" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "countryCode" TEXT NOT NULL DEFAULT 'IN',
    "sector" TEXT NOT NULL,
    "topics" JSONB NOT NULL,
    "summary" TEXT NOT NULL,
    "selectionReason" TEXT NOT NULL,
    "sourceStatus" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "sourceReviewedAt" DATETIME NOT NULL,
    "sourceNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Founder" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startupSlug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "education" JSONB NOT NULL,
    "priorOrganizations" JSONB NOT NULL,
    "interests" JSONB NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "sourceReviewedAt" DATETIME NOT NULL,
    "sourceNotes" TEXT,
    "email" TEXT,
    "emailStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "emailSourceUrl" TEXT,
    "emailCheckedAt" DATETIME,
    "emailVerificationNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Founder_startupSlug_fkey" FOREIGN KEY ("startupSlug") REFERENCES "Startup" ("slug") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Startup_website_key" ON "Startup"("website");

-- CreateIndex
CREATE INDEX "Startup_sector_idx" ON "Startup"("sector");

-- CreateIndex
CREATE INDEX "Startup_countryCode_idx" ON "Startup"("countryCode");

-- CreateIndex
CREATE INDEX "Founder_startupSlug_idx" ON "Founder"("startupSlug");

-- CreateIndex
CREATE INDEX "Founder_emailStatus_idx" ON "Founder"("emailStatus");
