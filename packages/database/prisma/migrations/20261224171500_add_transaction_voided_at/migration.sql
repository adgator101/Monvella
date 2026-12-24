-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN "voidedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Transaction_userId_voidedAt_idx" ON "Transaction"("userId", "voidedAt");
