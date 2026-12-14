-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('CASH', 'BANK', 'DIGITAL_WALLET', 'CUSTOM');

-- CreateEnum
CREATE TYPE "CategoryType" AS ENUM ('INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('INCOME', 'EXPENSE', 'TRANSFER');

-- CreateTable
CREATE TABLE "Account" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "type" "AccountType" NOT NULL,
    "customTypeName" VARCHAR(50),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'NPR',
    "openingBalance" DECIMAL(14,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "name" VARCHAR(60) NOT NULL,
    "type" "CategoryType" NOT NULL,
    "parentId" UUID,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isUncategorised" BOOLEAN NOT NULL DEFAULT false,
    "iconKey" VARCHAR(40),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "TransactionType" NOT NULL,
    "accountId" UUID NOT NULL,
    "destinationAccountId" UUID,
    "categoryId" UUID,
    "amount" DECIMAL(14,2) NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "description" VARCHAR(160),
    "notes" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Account_userId_createdAt_idx" ON "Account"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Category_userId_type_idx" ON "Category"("userId", "type");

-- CreateIndex
CREATE INDEX "Category_parentId_idx" ON "Category"("parentId");

-- CreateIndex
CREATE INDEX "Category_isSystem_type_idx" ON "Category"("isSystem", "type");

-- CreateIndex
CREATE INDEX "Transaction_userId_occurredAt_createdAt_idx" ON "Transaction"("userId", "occurredAt" DESC, "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Transaction_accountId_type_idx" ON "Transaction"("accountId", "type");

-- CreateIndex
CREATE INDEX "Transaction_destinationAccountId_type_idx" ON "Transaction"("destinationAccountId", "type");

-- CreateIndex
CREATE INDEX "Transaction_categoryId_idx" ON "Transaction"("categoryId");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_destinationAccountId_fkey" FOREIGN KEY ("destinationAccountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Domain Integrity Constraints (Account)
ALTER TABLE "Account"
  ADD CONSTRAINT "Account_openingBalance_non_negative_check"
    CHECK ("openingBalance" >= 0),
  ADD CONSTRAINT "Account_custom_type_name_check"
    CHECK (
      ("type" = 'CUSTOM' AND "customTypeName" IS NOT NULL AND LENGTH(BTRIM("customTypeName")) > 0)
      OR ("type" <> 'CUSTOM' AND "customTypeName" IS NULL)
    );

-- Domain Integrity Constraints (Category)
ALTER TABLE "Category"
  ADD CONSTRAINT "Category_system_ownership_check"
    CHECK (
      ("isSystem" = true AND "userId" IS NULL)
      OR ("isSystem" = false AND "userId" IS NOT NULL AND "isUncategorised" = false)
    ),
  ADD CONSTRAINT "Category_uncategorised_root_check"
    CHECK (
      ("isUncategorised" = false)
      OR ("isUncategorised" = true AND "isSystem" = true AND "parentId" IS NULL)
    ),
  ADD CONSTRAINT "Category_not_self_parent_check"
    CHECK ("parentId" IS NULL OR "parentId" <> "id");

CREATE UNIQUE INDEX "Category_system_uncategorised_type_key"
  ON "Category"("type")
  WHERE "isSystem" = true AND "isUncategorised" = true;

CREATE UNIQUE INDEX "Category_system_name_type_root_key"
  ON "Category"(LOWER("name"), "type")
  WHERE "isSystem" = true AND "parentId" IS NULL;

CREATE UNIQUE INDEX "Category_system_name_type_parent_key"
  ON "Category"(LOWER("name"), "type", "parentId")
  WHERE "isSystem" = true AND "parentId" IS NOT NULL;

CREATE UNIQUE INDEX "Category_user_name_type_root_key"
  ON "Category"("userId", LOWER("name"), "type")
  WHERE "userId" IS NOT NULL AND "parentId" IS NULL;

CREATE UNIQUE INDEX "Category_user_name_type_parent_key"
  ON "Category"("userId", LOWER("name"), "type", "parentId")
  WHERE "userId" IS NOT NULL AND "parentId" IS NOT NULL;

-- Domain Integrity Constraints (Transaction)
ALTER TABLE "Transaction"
  ADD CONSTRAINT "Transaction_amount_positive_check"
    CHECK ("amount" > 0),
  ADD CONSTRAINT "Transaction_shape_check"
    CHECK (
      (
        "type" = 'TRANSFER'
        AND "destinationAccountId" IS NOT NULL
        AND "destinationAccountId" <> "accountId"
        AND "categoryId" IS NULL
      )
      OR (
        "type" IN ('INCOME', 'EXPENSE')
        AND "destinationAccountId" IS NULL
        AND "categoryId" IS NOT NULL
      )
    );

-- Seed system-managed predefined and Uncategorised categories (idempotent deterministic UUIDs)
INSERT INTO "Category" ("id", "userId", "name", "type", "parentId", "isSystem", "isUncategorised", "iconKey", "createdAt", "updatedAt")
VALUES
  -- Expense parent categories
  ('10000000-0000-4000-8000-000000000001', NULL, 'Uncategorised', 'EXPENSE', NULL, true, true, 'uncategorised', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000010', NULL, 'Food', 'EXPENSE', NULL, true, false, 'food', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000020', NULL, 'Transport', 'EXPENSE', NULL, true, false, 'transport', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000030', NULL, 'Bills', 'EXPENSE', NULL, true, false, 'bills', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000040', NULL, 'Shopping', 'EXPENSE', NULL, true, false, 'shopping', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000050', NULL, 'Entertainment', 'EXPENSE', NULL, true, false, 'entertainment', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000060', NULL, 'Health', 'EXPENSE', NULL, true, false, 'health', NOW(), NOW()),
  -- Expense subcategories
  ('10000000-0000-4000-8000-000000000011', NULL, 'Groceries', 'EXPENSE', '10000000-0000-4000-8000-000000000010', true, false, 'food', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000012', NULL, 'Dining Out', 'EXPENSE', '10000000-0000-4000-8000-000000000010', true, false, 'food', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000021', NULL, 'Ride & Transit', 'EXPENSE', '10000000-0000-4000-8000-000000000020', true, false, 'transport', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000031', NULL, 'Electricity & Utilities', 'EXPENSE', '10000000-0000-4000-8000-000000000030', true, false, 'bills', NOW(), NOW()),
  ('10000000-0000-4000-8000-000000000032', NULL, 'Internet & Phone', 'EXPENSE', '10000000-0000-4000-8000-000000000030', true, false, 'bills', NOW(), NOW()),
  -- Income parent categories
  ('20000000-0000-4000-8000-000000000001', NULL, 'Uncategorised', 'INCOME', NULL, true, true, 'uncategorised', NOW(), NOW()),
  ('20000000-0000-4000-8000-000000000010', NULL, 'Salary', 'INCOME', NULL, true, false, 'salary', NOW(), NOW()),
  ('20000000-0000-4000-8000-000000000020', NULL, 'Freelance', 'INCOME', NULL, true, false, 'freelance', NOW(), NOW()),
  ('20000000-0000-4000-8000-000000000030', NULL, 'Business', 'INCOME', NULL, true, false, 'business', NOW(), NOW()),
  ('20000000-0000-4000-8000-000000000040', NULL, 'Investments', 'INCOME', NULL, true, false, 'investments', NOW(), NOW()),
  ('20000000-0000-4000-8000-000000000050', NULL, 'Gift', 'INCOME', NULL, true, false, 'gift', NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;
