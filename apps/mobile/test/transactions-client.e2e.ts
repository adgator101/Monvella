import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { HttpExceptionFilter } from '../../api/dist/common/filters/http-exception.filter.js';
import type { PrismaService as PrismaServiceType } from '../../api/dist/prisma/prisma.service.js';
import {
  ApiError,
  createApiClient,
  type StoredTokens,
} from '../src/services/api-client-core.ts';
import { formatMoney, sumMoneyStrings } from '../src/utils/money.ts';

function loadApiEnv(): void {
  const envPath = resolve(import.meta.dirname, '../../api/.env');
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed
      .slice(eqIndex + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function createMemoryTokenStore() {
  let current: StoredTokens | null = null;
  return {
    getTokens: async () => (current ? { ...current } : null),
    saveTokens: async (tokens: StoredTokens) => {
      current = { ...tokens };
    },
    clearTokens: async () => {
      current = null;
    },
  };
}

describe('Mobile Transactions & Accounts Client <-> NestJS API (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaServiceType;
  let baseUrl = '';
  let userId = '';

  const testEmail = `mobile.tx.e2e.${Date.now()}@example.com`;
  const password = 'StrongPassword123!';

  before(async () => {
    loadApiEnv();
    const [{ AppModule }, { PrismaService }] = await Promise.all([
      import('../../api/dist/app.module.js'),
      import('../../api/dist/prisma/prisma.service.js'),
    ]);

    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.listen(0, '127.0.0.1');

    const address = app.getHttpServer().address();
    assert.ok(address && typeof address !== 'string');
    baseUrl = `http://127.0.0.1:${address.port}/v1`;
    prisma = app.get(PrismaService);
  });

  after(async () => {
    if (prisma && userId) {
      await prisma.transaction.deleteMany({ where: { userId } });
      await prisma.account.deleteMany({ where: { userId } });
      await prisma.category.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    if (app) {
      await app.close();
    }
  });

  it('completes accounts, categories, income, expense, transfer, history, and detail flows', async () => {
    const store = createMemoryTokenStore();
    const client = createApiClient({
      getBaseUrl: () => baseUrl,
      tokenStore: store,
    });

    const auth = await client.registerRequest({
      email: testEmail,
      password,
      displayName: 'Mobile Tx User',
    });
    userId = auth.user.id;
    await store.saveTokens({
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
    });

    const cash = await client.createAccountRequest({
      name: 'Pocket Cash',
      type: 'CASH',
      openingBalance: '1000.00',
    });
    const bank = await client.createAccountRequest({
      name: 'Global IME',
      type: 'BANK',
      openingBalance: '5000.00',
    });
    const coop = await client.createAccountRequest({
      name: 'Ward Coop',
      type: 'CUSTOM',
      customTypeName: 'Cooperative',
      openingBalance: '250.50',
    });

    const expCategories = await client.fetchCategoriesRequest('EXPENSE');
    const food = expCategories.find((c) => c.name === 'Food');
    assert.ok(food);

    const customCat = await client.createCategoryRequest({
      name: 'Chiya',
      type: 'EXPENSE',
      parentId: food.id,
      iconKey: 'food',
    });
    assert.equal(customCat.parentId, food.id);

    // Expense with Uncategorised default
    const uncatExpense = await client.createTransactionRequest({
      type: 'EXPENSE',
      accountId: cash.id,
      amount: '150.25',
      occurredAt: '2026-12-18',
      description: 'Quick snack',
    });
    assert.equal(uncatExpense.category?.isUncategorised, true);
    assert.equal(uncatExpense.category?.name, 'Uncategorised');

    // Expense under custom subcategory
    await client.createTransactionRequest({
      type: 'EXPENSE',
      accountId: cash.id,
      categoryId: customCat.id,
      amount: '49.75',
      occurredAt: '2026-12-19',
      description: 'Morning chiya',
    });

    // Income into bank
    await client.createTransactionRequest({
      type: 'INCOME',
      accountId: bank.id,
      amount: '2500.00',
      occurredAt: '2026-12-19',
      description: 'Freelance gig',
    });

    // Transfer bank -> coop
    const transfer = await client.createTransactionRequest({
      type: 'TRANSFER',
      accountId: bank.id,
      destinationAccountId: coop.id,
      amount: '1000.00',
      occurredAt: '2026-12-19',
      description: 'Monthly deposit',
    });
    assert.equal(transfer.type, 'TRANSFER');
    assert.equal(transfer.category, null);

    // Reject same-account transfer
    await assert.rejects(
      () =>
        client.createTransactionRequest({
          type: 'TRANSFER',
          accountId: bank.id,
          destinationAccountId: bank.id,
          amount: '100.00',
          occurredAt: '2026-12-19',
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 400,
    );

    const accountsAfter = await client.fetchAccountsRequest();
    const byId = new Map(accountsAfter.accounts.map((a) => [a.id, a]));
    assert.equal(byId.get(cash.id)?.currentBalance, '800.00');
    assert.equal(byId.get(bank.id)?.currentBalance, '6500.00');
    assert.equal(byId.get(coop.id)?.currentBalance, '1250.50');
    assert.equal(accountsAfter.totalBalance, '8550.50');

    const history = await client.fetchTransactionsRequest();
    assert.equal(history.length, 4);

    const detail = await client.fetchTransactionByIdRequest(transfer.id);
    assert.equal(detail.destinationAccount?.id, coop.id);

    const summary = await client.fetchCategorySummaryRequest('EXPENSE');
    assert.equal(summary.totalAmount, '200.00');

    // Edit uncategorised expense: 150.25 -> 100.00
    const edited = await client.updateTransactionRequest(uncatExpense.id, {
      amount: '100.00',
      description: 'Smaller snack',
    });
    assert.equal(edited.amount, '100.00');
    assert.equal(edited.description, 'Smaller snack');
    assert.equal(edited.voidedAt, null);

    // Void the edited expense and verify idempotent repeat void
    const voided = await client.voidTransactionRequest(uncatExpense.id);
    assert.ok(voided.voidedAt);
    const repeatVoided = await client.voidTransactionRequest(uncatExpense.id);
    assert.equal(repeatVoided.voidedAt, voided.voidedAt);

    // Editing a voided transaction fails with 409
    await assert.rejects(
      () =>
        client.updateTransactionRequest(uncatExpense.id, {
          amount: '50.00',
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    // Voided record stays in history, excluded from balances and category summary
    const historyAfterVoid = await client.fetchTransactionsRequest();
    assert.equal(historyAfterVoid.length, 4);
    assert.ok(
      historyAfterVoid.find((t) => t.id === uncatExpense.id)?.voidedAt !== null,
    );

    const accountsAfterVoid = await client.fetchAccountsRequest();
    const afterVoidById = new Map(
      accountsAfterVoid.accounts.map((a) => [a.id, a]),
    );
    // cash: 1000.00 - 49.75 = 950.25 (voided 100.00 excluded)
    assert.equal(afterVoidById.get(cash.id)?.currentBalance, '950.25');
    assert.equal(accountsAfterVoid.totalBalance, '8700.75');

    const summaryAfterVoid =
      await client.fetchCategorySummaryRequest('EXPENSE');
    assert.equal(summaryAfterVoid.totalAmount, '49.75');

    // Verify exact mobile money helpers (no float drift)
    assert.equal(sumMoneyStrings(['0.10', '0.20']), '0.30');
    assert.equal(formatMoney('8550.50', 'NPR'), 'NPR 8,550.50');
    assert.equal(
      formatMoney('150.00', 'NPR', { hideZeroDecimals: true, sign: '-' }),
      '- NPR 150',
    );
  });
});
