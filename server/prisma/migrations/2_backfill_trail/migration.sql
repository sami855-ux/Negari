-- Gives reports created before the trail existed the steps that can be read from their dates.
INSERT INTO "ReportEvent" ("id", "reportId", "type", "actorId", "actorRole", "images", "createdAt")
SELECT gen_random_uuid()::text, "id", 'REPORTED', "reporterId", 'CITIZEN', '{}', "createdAt" FROM "Report";

INSERT INTO "ReportEvent" ("id", "reportId", "type", "actorId", "actorRole", "images", "createdAt")
SELECT gen_random_uuid()::text, "id", 'STARTED', "assignedToWorkerId", 'WORKER', '{}', "inProgressAt"
FROM "Report" WHERE "inProgressAt" IS NOT NULL;

INSERT INTO "ReportEvent" ("id", "reportId", "type", "actorId", "actorRole", "note", "images", "createdAt")
SELECT gen_random_uuid()::text, "id", 'RESOLVED', "assignedToWorkerId", 'WORKER', "resolutionNote", "resolutionImages", "resolvedAt"
FROM "Report" WHERE "resolvedAt" IS NOT NULL;

INSERT INTO "ReportEvent" ("id", "reportId", "type", "actorId", "actorRole", "note", "images", "createdAt")
SELECT gen_random_uuid()::text, "id", 'REJECTED', "assignedToId", 'OFFICER', "rejectionReason", '{}', "rejectedAt"
FROM "Report" WHERE "rejectedAt" IS NOT NULL;

-- The old server never asked for a verified email, so accounts that already exist keep working.
UPDATE "User" SET "isVerified" = true;
