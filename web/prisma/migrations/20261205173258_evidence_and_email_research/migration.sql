-- CreateTable
CREATE TABLE "FounderFact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "founderId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "sourceKind" TEXT NOT NULL,
    "sourceReviewedAt" DATETIME NOT NULL,
    "managedBy" TEXT NOT NULL DEFAULT 'manual',
    CONSTRAINT "FounderFact_kind_check" CHECK ("kind" IN ('EDUCATION','EMPLOYMENT','FOUNDED_COMPANY','RESEARCH','PROJECT','INTEREST')),
    CONSTRAINT "FounderFact_source_kind_check" CHECK ("sourceKind" IN ('ACCELERATOR','COMPANY','FOUNDER','PUBLIC_INSTITUTION')),
    CONSTRAINT "FounderFact_founderId_fkey" FOREIGN KEY ("founderId") REFERENCES "Founder" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EmailCandidate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startupSlug" TEXT NOT NULL,
    "founderId" TEXT,
    "address" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "contactKind" TEXT NOT NULL,
    "discoveryStatus" TEXT NOT NULL,
    "attributionStatus" TEXT NOT NULL,
    "attributionNote" TEXT NOT NULL,
    "attributionSourceUrl" TEXT,
    "sourceUrl" TEXT NOT NULL,
    "sourceReviewedAt" DATETIME NOT NULL,
    "sourcePublishedOn" DATETIME,
    "purpose" TEXT NOT NULL,
    "discoveryHash" TEXT,
    "mxStatus" TEXT NOT NULL DEFAULT 'NOT_CHECKED',
    "mxRecords" JSONB NOT NULL DEFAULT '[]',
    "dnsCheckedAt" DATETIME,
    "dnsError" TEXT,
    "mailboxStatus" TEXT NOT NULL DEFAULT 'NOT_CHECKED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmailCandidate_contact_check" CHECK (("contactKind" = 'FOUNDER' AND "founderId" IS NOT NULL AND "attributionStatus" IN ('EXPLICIT','NAME_MATCH')) OR ("contactKind" = 'SHARED' AND "founderId" IS NULL AND "attributionStatus" = 'SHARED') OR ("contactKind" = 'UNATTRIBUTED' AND "founderId" IS NULL AND "attributionStatus" = 'UNATTRIBUTED')),
    CONSTRAINT "EmailCandidate_discovery_check" CHECK ("discoveryStatus" IN ('PUBLICLY_LISTED','INFERRED')),
    CONSTRAINT "EmailCandidate_attribution_evidence_check" CHECK ("attributionStatus" != 'EXPLICIT' OR "attributionSourceUrl" IS NOT NULL),
    CONSTRAINT "EmailCandidate_mx_check" CHECK ("mxStatus" IN ('NOT_CHECKED','MX_PRESENT','IMPLICIT_MX','NULL_MX','NO_MAIL_ROUTE','DOMAIN_NOT_FOUND','INCONCLUSIVE')),
    CONSTRAINT "EmailCandidate_mailbox_check" CHECK ("mailboxStatus" = 'NOT_CHECKED'),
    CONSTRAINT "EmailCandidate_startupSlug_fkey" FOREIGN KEY ("startupSlug") REFERENCES "Startup" ("slug") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "EmailCandidate_founderId_startupSlug_fkey" FOREIGN KEY ("founderId", "startupSlug") REFERENCES "Founder" ("id", "startupSlug") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Founder" (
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
    "sources" JSONB NOT NULL DEFAULT '[]',
    "factsHash" TEXT,
    "email" TEXT,
    "emailStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "emailSourceUrl" TEXT,
    "emailCheckedAt" DATETIME,
    "emailVerificationNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Founder_startupSlug_fkey" FOREIGN KEY ("startupSlug") REFERENCES "Startup" ("slug") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Founder" ("bio", "createdAt", "education", "email", "emailCheckedAt", "emailSourceUrl", "emailStatus", "emailVerificationNotes", "id", "interests", "name", "priorOrganizations", "role", "sourceNotes", "sourceReviewedAt", "sourceUrl", "startupSlug", "updatedAt") SELECT "bio", "createdAt", "education", "email", "emailCheckedAt", "emailSourceUrl", "emailStatus", "emailVerificationNotes", "id", "interests", "name", "priorOrganizations", "role", "sourceNotes", "sourceReviewedAt", "sourceUrl", "startupSlug", "updatedAt" FROM "Founder";
DROP TABLE "Founder";
ALTER TABLE "new_Founder" RENAME TO "Founder";
CREATE INDEX "Founder_startupSlug_idx" ON "Founder"("startupSlug");
CREATE INDEX "Founder_emailStatus_idx" ON "Founder"("emailStatus");
CREATE UNIQUE INDEX "Founder_id_startupSlug_key" ON "Founder"("id", "startupSlug");
CREATE TABLE "new_Startup" (
    "slug" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "website" TEXT NOT NULL,
    "domain" TEXT,
    "city" TEXT,
    "indiaConnection" TEXT NOT NULL DEFAULT 'LISTED_LOCATION',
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
    "sources" JSONB NOT NULL DEFAULT '[]',
    "reviewStatus" TEXT NOT NULL DEFAULT 'READY',
    "reviewReason" TEXT,
    "factsHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Startup" ("countryCode", "createdAt", "location", "name", "sector", "selectionReason", "slug", "sourceNotes", "sourceReviewedAt", "sourceStatus", "sourceUrl", "summary", "topics", "updatedAt", "website") SELECT "countryCode", "createdAt", "location", "name", "sector", "selectionReason", "slug", "sourceNotes", "sourceReviewedAt", "sourceStatus", "sourceUrl", "summary", "topics", "updatedAt", "website" FROM "Startup";
DROP TABLE "Startup";
ALTER TABLE "new_Startup" RENAME TO "Startup";
CREATE UNIQUE INDEX "Startup_website_key" ON "Startup"("website");
CREATE UNIQUE INDEX "Startup_domain_key" ON "Startup"("domain");
CREATE INDEX "Startup_sector_idx" ON "Startup"("sector");
CREATE INDEX "Startup_countryCode_idx" ON "Startup"("countryCode");
CREATE INDEX "Startup_city_sector_idx" ON "Startup"("city", "sector");
CREATE INDEX "Startup_reviewStatus_idx" ON "Startup"("reviewStatus");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "FounderFact_founderId_kind_idx" ON "FounderFact"("founderId", "kind");

-- CreateIndex
CREATE INDEX "FounderFact_kind_value_idx" ON "FounderFact"("kind", "value");

-- CreateIndex
CREATE INDEX "EmailCandidate_founderId_idx" ON "EmailCandidate"("founderId");

-- CreateIndex
CREATE INDEX "EmailCandidate_domain_idx" ON "EmailCandidate"("domain");

-- CreateIndex
CREATE INDEX "EmailCandidate_mxStatus_idx" ON "EmailCandidate"("mxStatus");

-- CreateIndex
CREATE UNIQUE INDEX "EmailCandidate_startupSlug_address_key" ON "EmailCandidate"("startupSlug", "address");
