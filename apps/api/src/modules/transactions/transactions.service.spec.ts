import { jest } from '@jest/globals';
import {
  AccountType,
  CategoryType,
  Prisma,
  TransactionType,
} from '@monvella/database';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import type { AccountsService } from '../accounts/accounts.service.js';
import type { CategoriesService } from '../categories/categories.service.js';
import { TransactionsService } from './transactions.service.js';

function makeTxRow(overrides: Record<string, unknown> = {}) {
  const now = new Date('2026-12-24T10:00:00.000Z');
  return {
    id: 'tx-1',
    userId: 'user-1',
    type: TransactionType.EXPENSE,
    accountId: 'acc-1',
    destinationAccountId: null,
    categoryId: 'cat-food',
    amount: new Prisma.Decimal('150.00'),
    occurredAt: new Date('2026-12-20T00:00:00.000Z'),
    description: 'Momo',
    notes: 'Original note',
    voidedAt: null as Date | null,
    createdAt: now,
    updatedAt: now,
    account: {
      id: 'acc-1',
      name: 'Cash',
      type: AccountType.CASH,
      customTypeName: null,
      currency: 'NPR',
    },
    destinationAccount: null,
    category: {
      id: 'cat-food',
      name: 'Food',
      type: CategoryType.EXPENSE,
      parentId: null,
      isSystem: true,
      isUncategorised: false,
      iconKey: 'food',
      parent: null,
    },
    ...overrides,
  };
}

describe('TransactionsService unit tests', () => {
  function createHarness(txMock: Record<string, unknown>) {
    const prismaMock = {
      $transaction: jest
        .fn<(fn: (client: unknown) => Promise<unknown>) => Promise<unknown>>()
        .mockImplementation((fn) => fn({ transaction: txMock })),
    } as unknown as PrismaService;

    const accountsService = {
      findOwnedAccountOrThrow: jest
        .fn<(...args: unknown[]) => Promise<unknown>>()
        .mockResolvedValue({ id: 'acc-1' }),
    } as unknown as AccountsService;

    const categoriesService = {
      resolveCategoryForTransaction: jest
        .fn<(...args: unknown[]) => Promise<unknown>>()
        .mockResolvedValue({ id: 'cat-uncat-income', type: CategoryType.INCOME }),
    } as unknown as CategoriesService;

    const service = new TransactionsService(
      prismaMock,
      accountsService,
      categoriesService,
    );

    return { service, accountsService, categoriesService };
  }

  it('rejects editing a missing or cross-user transaction with NotFoundException', async () => {
    const txMock = {
      findFirst: jest.fn<() => Promise<unknown>>().mockResolvedValue(null),
    };
    const { service } = createHarness(txMock);

    await expect(
      service.updateTransaction('user-2', 'tx-1', { amount: '200.00' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects editing an already-voided transaction with ConflictException', async () => {
    const txMock = {
      findFirst: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValue(makeTxRow({ voidedAt: new Date('2026-12-24T11:00:00.000Z') })),
      updateMany: jest.fn<() => Promise<unknown>>(),
    };
    const { service } = createHarness(txMock);

    await expect(
      service.updateTransaction('user-1', 'tx-1', { amount: '200.00' }),
    ).rejects.toThrow(ConflictException);
    expect(txMock.updateMany).not.toHaveBeenCalled();
  });

  it('rejects editing if transaction is voided concurrently before updateMany commits', async () => {
    const txMock = {
      findFirst: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValueOnce(makeTxRow({ voidedAt: null }))
        .mockResolvedValueOnce({ voidedAt: new Date('2026-12-24T11:00:00.000Z') }),
      updateMany: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValue({ count: 0 }),
    };
    const { service } = createHarness(txMock);

    await expect(
      service.updateTransaction('user-1', 'tx-1', { amount: '200.00' }),
    ).rejects.toThrow(ConflictException);
  });

  it('resets category to matching Uncategorised when switching transaction type without categoryId', async () => {
    const updatedRow = makeTxRow({
      type: TransactionType.INCOME,
      categoryId: 'cat-uncat-income',
      description: null,
      notes: null,
    });
    const txMock = {
      findFirst: jest.fn<() => Promise<unknown>>().mockResolvedValue(makeTxRow()),
      updateMany: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValue({ count: 1 }),
      findFirstOrThrow: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValue(updatedRow),
    };
    const { service, categoriesService } = createHarness(txMock);

    await service.updateTransaction('user-1', 'tx-1', {
      type: TransactionType.INCOME,
      description: null,
      notes: '',
    });

    expect(categoriesService.resolveCategoryForTransaction).toHaveBeenCalledWith(
      'user-1',
      CategoryType.INCOME,
      undefined,
      expect.anything(),
    );
    expect(txMock.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'tx-1', userId: 'user-1', voidedAt: null },
        data: expect.objectContaining({
          type: TransactionType.INCOME,
          categoryId: 'cat-uncat-income',
          destinationAccountId: null,
          description: null,
          notes: null,
        }),
      }),
    );
  });

  it('rejects editing a transfer into the same source and destination account', async () => {
    const txMock = {
      findFirst: jest.fn<() => Promise<unknown>>().mockResolvedValue(
        makeTxRow({
          type: TransactionType.TRANSFER,
          accountId: 'acc-1',
          destinationAccountId: 'acc-2',
          categoryId: null,
          category: null,
        }),
      ),
    };
    const { service } = createHarness(txMock);

    await expect(
      service.updateTransaction('user-1', 'tx-1', {
        destinationAccountId: 'acc-1',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('voids an active transaction once and treats repeated void requests as idempotent', async () => {
    const voidedAt = new Date('2026-12-24T12:00:00.000Z');
    const txMock = {
      findFirst: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValueOnce(makeTxRow({ voidedAt: null }))
        .mockResolvedValueOnce(makeTxRow({ voidedAt })),
      updateMany: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValueOnce({ count: 1 }),
      findFirstOrThrow: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValueOnce(makeTxRow({ voidedAt })),
    };
    const { service } = createHarness(txMock);

    const first = await service.voidTransaction('user-1', 'tx-1');
    expect(first.voidedAt).toBe(voidedAt.toISOString());
    expect(txMock.updateMany).toHaveBeenCalledTimes(1);

    const second = await service.voidTransaction('user-1', 'tx-1');
    expect(second.voidedAt).toBe(voidedAt.toISOString());
    // Must not re-stamp or update an already-voided record
    expect(txMock.updateMany).toHaveBeenCalledTimes(1);
  });

  it('rejects voiding a missing or cross-user transaction with NotFoundException', async () => {
    const txMock = {
      findFirst: jest.fn<() => Promise<unknown>>().mockResolvedValue(null),
    };
    const { service } = createHarness(txMock);

    await expect(service.voidTransaction('user-2', 'tx-1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
