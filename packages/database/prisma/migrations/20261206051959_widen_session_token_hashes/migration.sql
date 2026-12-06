-- AlterTable
ALTER TABLE "AuthSession" ALTER COLUMN "refreshTokenHash" SET DATA TYPE TEXT,
ALTER COLUMN "previousTokenHash" SET DATA TYPE TEXT;
