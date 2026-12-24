import { CategoryType, Prisma, TransactionType } from '@monvella/database';
import type {
  CategoryResponse,
  CategorySubcategorySummaryResponse,
  CategorySummaryItemResponse,
  CategorySummaryResponse,
} from '@monvella/contracts';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  ZERO_DECIMAL,
  formatMoneyDecimal,
} from '../../common/money/money.utils.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateCategoryDto } from './dto/create-category.dto.js';

type PrismaDbClient = PrismaService | Prisma.TransactionClient;

export interface CategoryRow {
  id: string;
  userId: string | null;
  name: string;
  type: CategoryType;
  parentId: string | null;
  isSystem: boolean;
  isUncategorised: boolean;
  iconKey: string | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  private toCategoryResponse(
    category: CategoryRow,
    subcategories: CategoryResponse[] = [],
  ): CategoryResponse {
    return {
      id: category.id,
      name: category.name,
      type: category.type,
      parentId: category.parentId,
      isSystem: category.isSystem,
      isUncategorised: category.isUncategorised,
      iconKey: category.iconKey,
      createdAt: category.createdAt.toISOString(),
      updatedAt: category.updatedAt.toISOString(),
      subcategories,
    };
  }

  private sortCategories<T extends { isUncategorised: boolean; name: string }>(
    items: T[],
  ): T[] {
    return [...items].sort((a, b) => {
      if (a.isUncategorised !== b.isUncategorised) {
        return a.isUncategorised ? 1 : -1;
      }
      return a.name.localeCompare(b.name);
    });
  }

  /**
   * Protects system-managed predefined and Uncategorised categories from modification or deletion.
   */
  assertCategoryMutable(category: Pick<CategoryRow, 'isSystem' | 'isUncategorised'>): void {
    if (category.isSystem || category.isUncategorised) {
      throw new ForbiddenException(
        'System-managed categories cannot be modified or deleted.',
      );
    }
  }

  async createCategory(
    userId: string,
    dto: CreateCategoryDto,
  ): Promise<CategoryResponse> {
    const trimmedName = dto.name.trim();
    const parentId = dto.parentId ?? null;

    if (parentId) {
      const parent = await this.prisma.category.findFirst({
        where: {
          id: parentId,
          OR: [{ isSystem: true }, { userId }],
        },
      });

      if (!parent) {
        throw new NotFoundException('Parent category not found.');
      }

      if (parent.type !== dto.type) {
        throw new BadRequestException(
          'Subcategory must belong to a parent category of the same transaction type.',
        );
      }

      if (parent.parentId !== null) {
        throw new BadRequestException(
          'Category hierarchy supports a maximum depth of two levels.',
        );
      }

      if (parent.isUncategorised) {
        throw new BadRequestException(
          'Subcategories cannot be created under Uncategorised.',
        );
      }
    }

    const existingDuplicate = await this.prisma.category.findFirst({
      where: {
        type: dto.type,
        parentId,
        name: { equals: trimmedName, mode: 'insensitive' },
        OR: [{ isSystem: true }, { userId }],
      },
      select: { id: true },
    });

    if (existingDuplicate) {
      throw new ConflictException(
        'A category with this name already exists in this scope.',
      );
    }

    try {
      const created = await this.prisma.category.create({
        data: {
          userId,
          name: trimmedName,
          type: dto.type,
          parentId,
          isSystem: false,
          isUncategorised: false,
          iconKey: dto.iconKey ?? null,
        },
      });

      return this.toCategoryResponse(created, []);
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A category with this name already exists in this scope.',
        );
      }
      throw error;
    }
  }

  async listCategories(
    userId: string,
    type?: CategoryType,
  ): Promise<CategoryResponse[]> {
    const rows = await this.prisma.category.findMany({
      where: {
        ...(type ? { type } : {}),
        OR: [{ isSystem: true }, { userId }],
      },
    });

    const childrenByParent = new Map<string, CategoryResponse[]>();
    const roots: CategoryRow[] = [];

    for (const row of rows) {
      if (row.parentId === null) {
        roots.push(row);
      } else {
        const list = childrenByParent.get(row.parentId) ?? [];
        list.push(this.toCategoryResponse(row, []));
        childrenByParent.set(row.parentId, list);
      }
    }

    return this.sortCategories(roots).map((root) => {
      const children = this.sortCategories(childrenByParent.get(root.id) ?? []);
      return this.toCategoryResponse(root, children);
    });
  }

  async getCategoryById(
    userId: string,
    categoryId: string,
  ): Promise<CategoryResponse> {
    const category = await this.prisma.category.findFirst({
      where: {
        id: categoryId,
        OR: [{ isSystem: true }, { userId }],
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found.');
    }

    let subcategories: CategoryResponse[] = [];
    if (category.parentId === null) {
      const children = await this.prisma.category.findMany({
        where: {
          parentId: category.id,
          OR: [{ isSystem: true }, { userId }],
        },
      });
      subcategories = this.sortCategories(
        children.map((child) => this.toCategoryResponse(child, [])),
      );
    }

    return this.toCategoryResponse(category, subcategories);
  }

  async getUncategorisedCategory(
    type: CategoryType,
    db: PrismaDbClient = this.prisma,
  ): Promise<CategoryRow> {
    const category = await db.category.findFirst({
      where: {
        type,
        isSystem: true,
        isUncategorised: true,
      },
    });

    if (!category) {
      throw new InternalServerErrorException(
        `System Uncategorised category for ${type} is missing.`,
      );
    }

    return category;
  }

  async resolveCategoryForTransaction(
    userId: string,
    expectedType: CategoryType,
    categoryId?: string,
    db: PrismaDbClient = this.prisma,
  ): Promise<CategoryRow> {
    if (!categoryId) {
      return this.getUncategorisedCategory(expectedType, db);
    }

    const category = await db.category.findFirst({
      where: {
        id: categoryId,
        OR: [{ isSystem: true }, { userId }],
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found.');
    }

    if (category.type !== expectedType) {
      throw new BadRequestException(
        'Category type must match the transaction type.',
      );
    }

    return category;
  }

  /**
   * Aggregates INCOME or EXPENSE transactions by parent category (rolling subcategory
   * totals up into their parent category) using Prisma.Decimal. Transfers are excluded.
   */
  async getCategorySummary(
    userId: string,
    type: CategoryType,
  ): Promise<CategorySummaryResponse> {
    const transactionType =
      type === CategoryType.INCOME
        ? TransactionType.INCOME
        : TransactionType.EXPENSE;

    const [profile, categories, grouped] = await Promise.all([
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: { preferredCurrency: true },
      }),
      this.prisma.category.findMany({
        where: {
          type,
          OR: [{ isSystem: true }, { userId }],
        },
      }),
      this.prisma.transaction.groupBy({
        by: ['categoryId'],
        where: {
          userId,
          voidedAt: null,
          type: transactionType,
          categoryId: { not: null },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    const categoryById = new Map<string, CategoryRow>();
    const roots: CategoryRow[] = [];
    const childrenByParent = new Map<string, CategoryRow[]>();

    for (const cat of categories) {
      categoryById.set(cat.id, cat);
      if (cat.parentId === null) {
        roots.push(cat);
      } else {
        const list = childrenByParent.get(cat.parentId) ?? [];
        list.push(cat);
        childrenByParent.set(cat.parentId, list);
      }
    }

    const totalsByCategory = new Map<
      string,
      { amount: Prisma.Decimal; count: number }
    >();
    for (const row of grouped) {
      if (!row.categoryId) continue;
      totalsByCategory.set(row.categoryId, {
        amount: row._sum.amount ?? ZERO_DECIMAL,
        count: row._count._all,
      });
    }

    let grandTotal = ZERO_DECIMAL;
    const summaryItems: CategorySummaryItemResponse[] = [];

    for (const root of this.sortCategories(roots)) {
      const directStats = totalsByCategory.get(root.id) ?? {
        amount: ZERO_DECIMAL,
        count: 0,
      };
      let parentTotal = directStats.amount;
      let parentCount = directStats.count;

      const subSummaries: CategorySubcategorySummaryResponse[] = [];
      for (const child of this.sortCategories(childrenByParent.get(root.id) ?? [])) {
        const childStats = totalsByCategory.get(child.id);
        if (!childStats || childStats.count === 0) continue;
        parentTotal = parentTotal.plus(childStats.amount);
        parentCount += childStats.count;
        subSummaries.push({
          categoryId: child.id,
          categoryName: child.name,
          iconKey: child.iconKey,
          amount: formatMoneyDecimal(childStats.amount),
          transactionCount: childStats.count,
        });
      }

      grandTotal = grandTotal.plus(parentTotal);
      summaryItems.push({
        categoryId: root.id,
        categoryName: root.name,
        type: root.type,
        isSystem: root.isSystem,
        isUncategorised: root.isUncategorised,
        iconKey: root.iconKey,
        directAmount: formatMoneyDecimal(directStats.amount),
        totalAmount: formatMoneyDecimal(parentTotal),
        transactionCount: parentCount,
        subcategories: subSummaries,
      });
    }

    return {
      type,
      currency: profile?.preferredCurrency ?? 'NPR',
      totalAmount: formatMoneyDecimal(grandTotal),
      categories: summaryItems,
    };
  }
}
