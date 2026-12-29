-- CreateTable
CREATE TABLE "SentRequest" (
    "id" TEXT NOT NULL,
    "status" INTEGER,
    "body" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SentRequest_createdAt_idx" ON "SentRequest"("createdAt");

