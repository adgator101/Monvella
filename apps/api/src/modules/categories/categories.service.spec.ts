import { jest } from '@jest/globals';
import { CategoryType, Prisma, TransactionType } from '@monvella/database';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { CategoriesService } from './categories.service.js';

describe('CategoriesService unit tests', () => {
  it('forbids modifying or deleting system-managed and Uncategorised categories', () => {
    const service = new CategoriesService({} as PrismaService);

    expect(() =>
      service.assertCategoryMutable({ isSystem: true, isUncategorised: true }),
    ).toThrow(ForbiddenException);
    expect(() =>
      service.assertCategoryMutable({ isSystem: true, isUncategorised: false }),
    ).toThrow(ForbiddenException);
    expect(() =>
      service.assertCategoryMutable({ isSystem: false, isUncategorised: false }),
    ).not.toThrow();
  });

  it('rejects subcategories under another subcategory, mismatched types, and Uncategorised', async () => {
    const findFirst = jest
      .fn<() => Promise<unknown>>()
      .mockResolvedValueOnce({
        id: 'parent-sub',
        type: CategoryType.EXPENSE,
        parentId: 'grandparent',
        isUncategorised: false,
      })
      .mockResolvedValueOnce({
        id: 'parent-income',
        type: CategoryType.INCOME,
        parentId: null,
        isUncategorised: false,
      })
      .mockResolvedValueOnce({
        id: 'parent-uncat',
        type: CategoryType.EXPENSE,
        parentId: null,
        isUncategorised: true,
      });

    const service = new CategoriesService({
      category: { findFirst },
    } as unknown as PrismaService);

    await expect(
      service.createCategory('user-1', {
        name: 'Level 3',
        type: CategoryType.EXPENSE,
        parentId: 'parent-sub',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createCategory('user-1', {
        name: 'Wrong Type',
        type: CategoryType.EXPENSE,
        parentId: 'parent-income',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createCategory('user-1', {
        name: 'Under Uncategorised',
        type: CategoryType.EXPENSE,
        parentId: 'parent-uncat',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('excludes voided transactions when aggregating category summaries', async () => {
    const now = new Date('2026-12-24T00:00:00.000Z');
    const groupByMock = jest.fn<(...args: unknown[]) => Promise<unknown[]>>().mockResolvedValue([
      {
        categoryId: 'cat-food',
        _sum: { amount: new Prisma.Decimal('120.00') },
        _count: { _all: 1 },
      },
    ]);

    const service = new CategoriesService({
      userProfile: {
        findUnique: jest
          .fn<() => Promise<unknown>>()
          .mockResolvedValue({ preferredCurrency: 'NPR' }),
      },
      category: {
        findMany: jest.fn<() => Promise<unknown[]>>().mockResolvedValue([
          {
            id: 'cat-food',
            userId: null,
            name: 'Food',
            type: CategoryType.EXPENSE,
            parentId: null,
            isSystem: true,
            isUncategorised: false,
            iconKey: 'food',
            createdAt: now,
            updatedAt: now,
          },
        ]),
      },
      transaction: { groupBy: groupByMock },
    } as unknown as PrismaService);

    const summary = await service.getCategorySummary(
      'user-1',
      CategoryType.EXPENSE,
    );

    expect(summary.totalAmount).toBe('120.00');
    expect(groupByMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-1',
          voidedAt: null,
          type: TransactionType.EXPENSE,
        }),
      }),
    );
  });
});
