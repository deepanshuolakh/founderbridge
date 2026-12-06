-- CreateTable
CREATE TABLE "Profile" (
    "id" TEXT NOT NULL PRIMARY KEY CHECK ("id" = 'local'),
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "targetRole" TEXT NOT NULL,
    "workMode" TEXT NOT NULL CHECK ("workMode" IN ('ANY', 'REMOTE', 'HYBRID', 'ONSITE')),
    "skills" JSONB NOT NULL,
    "interests" JSONB NOT NULL,
    "preferredSectors" JSONB NOT NULL,
    "preferredLocations" JSONB NOT NULL,
    "education" JSONB NOT NULL,
    "experience" JSONB NOT NULL,
    "projects" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1 CHECK ("revision" > 0),
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
