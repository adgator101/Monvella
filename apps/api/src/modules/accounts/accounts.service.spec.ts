import { jest } from '@jest/globals';
import { AccountType, Prisma, TransactionType } from '@monvella/database';
import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { AccountsService } from './accounts.service.js';

describe('AccountsService unit tests', () => {
  it('calculates exact balances from opening balance, income, expenses, and transfers', async () => {
    const accountAId = '11111111-1111-4111-8111-111111111111';
    const accountBId = '22222222-2222-4222-8222-222222222222';
    const now = new Date('2026-12-19T00:00:00.000Z');

    const groupByMock = jest
      .fn<(...args: unknown[]) => Promise<unknown[]>>()
      // First call: sourceGroups (accountId, type)
      .mockResolvedValueOnce([
        {
          accountId: accountAId,
          type: TransactionType.INCOME,
          _sum: { amount: new Prisma.Decimal('1000.10') },
        },
        {
          accountId: accountAId,
          type: TransactionType.EXPENSE,
          _sum: { amount: new Prisma.Decimal('200.20') },
        },
        {
          accountId: accountAId,
          type: TransactionType.TRANSFER,
          _sum: { amount: new Prisma.Decimal('300.00') },
        },
      ])
      // Second call: incomingTransfers (destinationAccountId)
      .mockResolvedValueOnce([
        {
          destinationAccountId: accountBId,
          _sum: { amount: new Prisma.Decimal('300.00') },
        },
      ]);

    const prismaMock = {
      userProfile: {
        findUnique: jest
          .fn<() => Promise<unknown>>()
          .mockResolvedValue({ preferredCurrency: 'NPR' }),
      },
      account: {
        findMany: jest.fn<() => Promise<unknown[]>>().mockResolvedValue([
          {
            id: accountAId,
            userId: 'user-1',
            name: 'Cash',
            type: AccountType.CASH,
            customTypeName: null,
            currency: 'NPR',
            openingBalance: new Prisma.Decimal('500.30'),
            createdAt: now,
            updatedAt: now,
          },
          {
            id: accountBId,
            userId: 'user-1',
            name: 'Bank',
            type: AccountType.BANK,
            customTypeName: null,
            currency: 'NPR',
            openingBalance: new Prisma.Decimal('100.00'),
            createdAt: now,
            updatedAt: now,
          },
        ]),
      },
      transaction: { groupBy: groupByMock },
    } as unknown as PrismaService;

    const service = new AccountsService(prismaMock);
    const result = await service.listAccounts('user-1');

    // A: 500.30 + 1000.10 - 200.20 - 300.00 = 1000.20
    expect(result.accounts[0]?.currentBalance).toBe('1000.20');
    // B: 100.00 + 300.00 = 400.00
    expect(result.accounts[1]?.currentBalance).toBe('400.00');
    // Total: 1400.20 (transfer is net-zero across accounts)
    expect(result.totalBalance).toBe('1400.20');

    // Verify voided transactions are excluded from both balance aggregations
    expect(groupByMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          voidedAt: null,
        }),
      }),
    );
    expect(groupByMock).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          voidedAt: null,
          type: TransactionType.TRANSFER,
        }),
      }),
    );
  });

  it('enforces customTypeName rules for CUSTOM and predefined account types', async () => {
    const prismaMock = {} as PrismaService;
    const service = new AccountsService(prismaMock);

    await expect(
      service.createAccount('user-1', {
        name: 'My Coop',
        type: AccountType.CUSTOM,
        openingBalance: '0.00',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createAccount('user-1', {
        name: 'Cash Wallet',
        type: AccountType.CASH,
        customTypeName: 'Extra',
        openingBalance: '0.00',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
