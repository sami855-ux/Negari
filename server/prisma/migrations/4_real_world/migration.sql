-- CreateEnum
CREATE TYPE "ReportChannel" AS ENUM ('APP', 'SMS', 'TELEGRAM');

-- CreateEnum
CREATE TYPE "HoldReason" AS ENUM ('PARTS', 'WEATHER', 'ACCESS', 'OTHER_CREW', 'SAFETY', 'OTHER');

-- CreateEnum
CREATE TYPE "TeamKind" AS ENUM ('INTERNAL', 'PARTNER');

-- CreateEnum
CREATE TYPE "CostKind" AS ENUM ('MATERIAL', 'LABOR', 'TRANSPORT', 'OTHER');

-- AlterEnum

ALTER TYPE "ActivityAction" ADD VALUE 'REPORT_HELD';
ALTER TYPE "ActivityAction" ADD VALUE 'REPORT_MERGED';
ALTER TYPE "ActivityAction" ADD VALUE 'ALERT_ANSWERED';
ALTER TYPE "ActivityAction" ADD VALUE 'COST_CHANGED';
ALTER TYPE "ActivityAction" ADD VALUE 'TEAM_CHANGED';
ALTER TYPE "ActivityAction" ADD VALUE 'ROTA_CHANGED';
ALTER TYPE "ActivityAction" ADD VALUE 'PLAN_CHANGED';

-- AlterEnum

ALTER TYPE "NotificationType" ADD VALUE 'DANGER';
ALTER TYPE "NotificationType" ADD VALUE 'PLANNED_WORK';

-- AlterEnum

ALTER TYPE "ReportEventType" ADD VALUE 'ALERTED';
ALTER TYPE "ReportEventType" ADD VALUE 'ALERT_ANSWERED';
ALTER TYPE "ReportEventType" ADD VALUE 'HELD';
ALTER TYPE "ReportEventType" ADD VALUE 'RESUMED';
ALTER TYPE "ReportEventType" ADD VALUE 'HANDED_BACK';
ALTER TYPE "ReportEventType" ADD VALUE 'MOVED';
ALTER TYPE "ReportEventType" ADD VALUE 'MERGED';
ALTER TYPE "ReportEventType" ADD VALUE 'SEPARATED';
ALTER TYPE "ReportEventType" ADD VALUE 'SENT_TO_PARTNER';
ALTER TYPE "ReportEventType" ADD VALUE 'PARTNER_ACCEPTED';
ALTER TYPE "ReportEventType" ADD VALUE 'PARTNER_DECLINED';

-- AlterEnum

ALTER TYPE "TargetType" ADD VALUE 'TEAM';
ALTER TYPE "TargetType" ADD VALUE 'PLAN';

-- AlterTable
ALTER TABLE "Region" ADD COLUMN     "budget" DECIMAL(16,2);

-- AlterTable
ALTER TABLE "Report" ADD COLUMN     "alertAnsweredAt" TIMESTAMP(3),
ADD COLUMN     "alertAnsweredById" TEXT,
ADD COLUMN     "alertRaisedAt" TIMESTAMP(3),
ADD COLUMN     "alertTo" TEXT[],
ADD COLUMN     "alertedAt" TIMESTAMP(3),
ADD COLUMN     "channel" "ReportChannel" NOT NULL DEFAULT 'APP',
ADD COLUMN     "escalationLevel" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "handedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "heldAt" TIMESTAMP(3),
ADD COLUMN     "holdNote" TEXT,
ADD COLUMN     "holdReason" "HoldReason",
ADD COLUMN     "holdRemindedAt" TIMESTAMP(3),
ADD COLUMN     "holdUntil" TIMESTAMP(3),
ADD COLUMN     "isApproximate" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isDanger" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "mergedAt" TIMESTAMP(3),
ADD COLUMN     "mergedIntoId" TEXT,
ADD COLUMN     "partner" JSONB,
ADD COLUMN     "partnerToken" TEXT,
ADD COLUMN     "proof" JSONB,
ADD COLUMN     "teamId" TEXT;

-- AlterTable
ALTER TABLE "ReportCategory" ADD COLUMN     "teamId" TEXT;

-- AlterTable
ALTER TABLE "ReportEvent" ADD COLUMN     "label" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "awayFrom" TIMESTAMP(3),
ADD COLUMN     "awayUntil" TIMESTAMP(3),
ADD COLUMN     "deputyId" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "teamId" TEXT;

-- CreateTable
CREATE TABLE "Team" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "TeamKind" NOT NULL DEFAULT 'INTERNAL',
    "email" TEXT,
    "phone" TEXT,
    "leadId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shift" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "regionId" TEXT,
    "days" INTEGER[],
    "startsAt" INTEGER NOT NULL,
    "endsAt" INTEGER NOT NULL,

    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportCost" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "kind" "CostKind" NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" DECIMAL(12,2) NOT NULL DEFAULT 1,
    "unit" TEXT,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "addedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportCost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlannedWork" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "categoryId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "radius" INTEGER NOT NULL,
    "place" TEXT,
    "regionId" TEXT,
    "createdById" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlannedWork_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BotSession" (
    "id" TEXT NOT NULL,
    "step" TEXT,
    "data" JSONB NOT NULL DEFAULT '{}',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BotSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Team_name_key" ON "Team"("name");

-- CreateIndex
CREATE INDEX "Shift_userId_idx" ON "Shift"("userId");

-- CreateIndex
CREATE INDEX "ReportCost_reportId_idx" ON "ReportCost"("reportId");

-- CreateIndex
CREATE INDEX "ReportCost_createdAt_idx" ON "ReportCost"("createdAt");

-- CreateIndex
CREATE INDEX "PlannedWork_endsAt_idx" ON "PlannedWork"("endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "Report_partnerToken_key" ON "Report"("partnerToken");

-- CreateIndex
CREATE INDEX "Report_teamId_idx" ON "Report"("teamId");

-- CreateIndex
CREATE INDEX "Report_mergedIntoId_idx" ON "Report"("mergedIntoId");

-- CreateIndex
CREATE INDEX "Report_categoryId_idx" ON "Report"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "User_phone_key" ON "User"("phone");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_deputyId_fkey" FOREIGN KEY ("deputyId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_alertAnsweredById_fkey" FOREIGN KEY ("alertAnsweredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "Report"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCategory" ADD CONSTRAINT "ReportCategory_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCost" ADD CONSTRAINT "ReportCost_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "Report"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportCost" ADD CONSTRAINT "ReportCost_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedWork" ADD CONSTRAINT "PlannedWork_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ReportCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedWork" ADD CONSTRAINT "PlannedWork_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlannedWork" ADD CONSTRAINT "PlannedWork_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

