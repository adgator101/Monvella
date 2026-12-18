import { CategoryType, Prisma, TransactionType } from '@monvella/database';
import type { TransactionResponse } from '@monvella/contracts';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { parseStrictTransactionDate } from '../../common/date/date.utils.js';
import {
  formatMoneyDecimal,
  parsePositiveMoney,
} from '../../common/money/money.utils.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AccountsService } from '../accounts/accounts.service.js';
import { CategoriesService } from '../categories/categories.service.js';
import type { CreateTransactionDto } from './dto/create-transaction.dto.js';

const TRANSACTION_INCLUDE = {
  account: {
    select: {
      id: true,
      name: true,
      type: true,
      customTypeName: true,
      currency: true,
    },
  },
  destinationAccount: {
    select: {
      id: true,
      name: true,
      type: true,
      customTypeName: true,
      currency: true,
    },
  },
  category: {
    select: {
      id: true,
      name: true,
      type: true,
      parentId: true,
      isSystem: true,
      isUncategorised: true,
      iconKey: true,
      parent: {
        select: {
          name: true,
        },
      },
    },
  },
} satisfies Prisma.TransactionInclude;

type TransactionWithRelations = Prisma.TransactionGetPayload<{
  include: typeof TRANSACTION_INCLUDE;
}>;

@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accountsService: AccountsService,
    private readonly categoriesService: CategoriesService,
  ) {}

  private toTransactionResponse(row: TransactionWithRelations): TransactionResponse {
    return {
      id: row.id,
      type: row.type,
      amount: formatMoneyDecimal(row.amount),
      currency: row.account.currency,
      occurredAt: row.occurredAt.toISOString(),
      description: row.description,
      notes: row.notes,
      account: {
        id: row.account.id,
        name: row.account.name,
        type: row.account.type,
        customTypeName: row.account.customTypeName,
        currency: row.account.currency,
      },
      destinationAccount: row.destinationAccount
        ? {
            id: row.destinationAccount.id,
            name: row.destinationAccount.name,
            type: row.destinationAccount.type,
            customTypeName: row.destinationAccount.customTypeName,
            currency: row.destinationAccount.currency,
          }
        : null,
      category: row.category
        ? {
            id: row.category.id,
            name: row.category.name,
            type: row.category.type,
            parentId: row.category.parentId,
            parentName: row.category.parent?.name ?? null,
            isSystem: row.category.isSystem,
            isUncategorised: row.category.isUncategorised,
            iconKey: row.category.iconKey,
          }
        : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async createTransaction(
    userId: string,
    dto: CreateTransactionDto,
  ): Promise<TransactionResponse> {
    const amount = parsePositiveMoney(dto.amount, 'amount');
    const occurredAt = parseStrictTransactionDate(dto.occurredAt);
    const description = dto.description?.trim() || null;
    const notes = dto.notes?.trim() || null;

    const created = await this.prisma.$transaction(async (tx) => {
      await this.accountsService.findOwnedAccountOrThrow(
        userId,
        dto.accountId,
        tx,
        dto.type === TransactionType.TRANSFER
          ? 'Source account not found.'
          : 'Account not found.',
      );

      if (dto.type === TransactionType.TRANSFER) {
        if (!dto.destinationAccountId) {
          throw new BadRequestException(
            'destinationAccountId is required for transfer transactions.',
          );
        }
        if (dto.destinationAccountId === dto.accountId) {
          throw new BadRequestException(
            'Transfers must use two distinct accounts.',
          );
        }
        if (dto.categoryId) {
          throw new BadRequestException(
            'Transfer transactions must not include a category.',
          );
        }

        await this.accountsService.findOwnedAccountOrThrow(
          userId,
          dto.destinationAccountId,
          tx,
          'Destination account not found.',
        );

        return tx.transaction.create({
          data: {
            userId,
            type: TransactionType.TRANSFER,
            accountId: dto.accountId,
            destinationAccountId: dto.destinationAccountId,
            categoryId: null,
            amount,
            occurredAt,
            description,
            notes,
          },
          include: TRANSACTION_INCLUDE,
        });
      }

      if (dto.destinationAccountId) {
        throw new BadRequestException(
          'destinationAccountId is only valid for transfer transactions.',
        );
      }

      const expectedCategoryType =
        dto.type === TransactionType.INCOME
          ? CategoryType.INCOME
          : CategoryType.EXPENSE;

      const resolvedCategory =
        await this.categoriesService.resolveCategoryForTransaction(
          userId,
          expectedCategoryType,
          dto.categoryId,
          tx,
        );

      return tx.transaction.create({
        data: {
          userId,
          type: dto.type,
          accountId: dto.accountId,
          destinationAccountId: null,
          categoryId: resolvedCategory.id,
          amount,
          occurredAt,
          description,
          notes,
        },
        include: TRANSACTION_INCLUDE,
      });
    });

    return this.toTransactionResponse(created);
  }

  async listTransactions(userId: string): Promise<TransactionResponse[]> {
    const rows = await this.prisma.transaction.findMany({
      where: { userId },
      include: TRANSACTION_INCLUDE,
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
    });

    return rows.map((row) => this.toTransactionResponse(row));
  }

  async getTransactionById(
    userId: string,
    transactionId: string,
  ): Promise<TransactionResponse> {
    const row = await this.prisma.transaction.findFirst({
      where: {
        id: transactionId,
        userId,
      },
      include: TRANSACTION_INCLUDE,
    });

    if (!row) {
      throw new NotFoundException('Transaction not found.');
    }

    return this.toTransactionResponse(row);
  }
}
