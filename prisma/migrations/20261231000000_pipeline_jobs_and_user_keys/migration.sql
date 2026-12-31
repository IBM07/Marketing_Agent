-- CreateEnum
CREATE TYPE "PipelineJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'DONE', 'FAILED');

-- AlterTable
ALTER TABLE "EmailLog" ADD COLUMN     "error" TEXT;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "pipelineJobId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "cerebrasApiKey" TEXT,
ADD COLUMN     "geminiApiKey" TEXT,
ADD COLUMN     "groqApiKey" TEXT,
ADD COLUMN     "serperApiKey" TEXT;

-- CreateTable
CREATE TABLE "PipelineJob" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "prompt" TEXT NOT NULL,
    "status" "PipelineJobStatus" NOT NULL DEFAULT 'QUEUED',
    "totalUrls" INTEGER NOT NULL DEFAULT 0,
    "processedUrls" INTEGER NOT NULL DEFAULT 0,
    "leadsFound" INTEGER NOT NULL DEFAULT 0,
    "pendingValidations" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PipelineJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PipelineJob_workspaceId_createdAt_idx" ON "PipelineJob"("workspaceId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Lead_pipelineJobId_idx" ON "Lead"("pipelineJobId");

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_pipelineJobId_fkey" FOREIGN KEY ("pipelineJobId") REFERENCES "PipelineJob"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PipelineJob" ADD CONSTRAINT "PipelineJob_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

