import { jest } from '@jest/globals';
import { CategoryType } from '@monvella/database';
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
});
