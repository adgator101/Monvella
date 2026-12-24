import { AccountType, Prisma, TransactionType } from '@monvella/database';
import type {
  AccountResponse,
  AccountsListResponse,
} from '@monvella/contracts';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ZERO_DECIMAL,
  formatMoneyDecimal,
  parseNonNegativeMoney,
} from '../../common/money/money.utils.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { CreateAccountDto } from './dto/create-account.dto.js';

type PrismaDbClient = PrismaService | Prisma.TransactionClient;

interface AccountRow {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  customTypeName: string | null;
  currency: string;
  openingBalance: Prisma.Decimal;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class AccountsService {
  constructor(private readonly prisma: PrismaService) {}

  private toAccountResponse(
    account: AccountRow,
    currentBalance: Prisma.Decimal,
  ): AccountResponse {
    return {
      id: account.id,
      name: account.name,
      type: account.type,
      customTypeName: account.customTypeName,
      currency: account.currency,
      openingBalance: formatMoneyDecimal(account.openingBalance),
      currentBalance: formatMoneyDecimal(currentBalance),
      createdAt: account.createdAt.toISOString(),
      updatedAt: account.updatedAt.toISOString(),
    };
  }

  /**
   * Computes exact account balances from openingBalance + INCOME - EXPENSE
   * - outgoing TRANSFER + incoming TRANSFER using Prisma.Decimal arithmetic.
   */
  async calculateBalancesForAccounts(
    userId: string,
    accountIds: string[],
    db: PrismaDbClient = this.prisma,
  ): Promise<Map<string, Prisma.Decimal>> {
    const deltas = new Map<string, Prisma.Decimal>();
    for (const id of accountIds) {
      deltas.set(id, ZERO_DECIMAL);
    }

    if (accountIds.length === 0) {
      return deltas;
    }

    const [sourceGroups, incomingTransfers] = await Promise.all([
      db.transaction.groupBy({
        by: ['accountId', 'type'],
        where: {
          userId,
          voidedAt: null,
          accountId: { in: accountIds },
        },
        _sum: { amount: true },
      }),
      db.transaction.groupBy({
        by: ['destinationAccountId'],
        where: {
          userId,
          voidedAt: null,
          type: TransactionType.TRANSFER,
          destinationAccountId: { in: accountIds },
        },
        _sum: { amount: true },
      }),
    ]);

    for (const group of sourceGroups) {
      const amount = group._sum.amount ?? ZERO_DECIMAL;
      const current = deltas.get(group.accountId) ?? ZERO_DECIMAL;
      if (group.type === TransactionType.INCOME) {
        deltas.set(group.accountId, current.plus(amount));
      } else {
        // EXPENSE and outgoing TRANSFER both decrease the source account balance.
        deltas.set(group.accountId, current.minus(amount));
      }
    }

    for (const group of incomingTransfers) {
      if (!group.destinationAccountId) continue;
      const amount = group._sum.amount ?? ZERO_DECIMAL;
      const current = deltas.get(group.destinationAccountId) ?? ZERO_DECIMAL;
      deltas.set(group.destinationAccountId, current.plus(amount));
    }

    return deltas;
  }

  async createAccount(
    userId: string,
    dto: CreateAccountDto,
  ): Promise<AccountResponse> {
    const openingBalance = parseNonNegativeMoney(
      dto.openingBalance,
      'openingBalance',
    );
    const trimmedCustomType = dto.customTypeName?.trim() || null;

    if (dto.type === AccountType.CUSTOM && !trimmedCustomType) {
      throw new BadRequestException(
        'customTypeName is required when account type is CUSTOM.',
      );
    }
    if (dto.type !== AccountType.CUSTOM && trimmedCustomType !== null) {
      throw new BadRequestException(
        'customTypeName can only be provided when account type is CUSTOM.',
      );
    }

    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
      select: { preferredCurrency: true },
    });
    const currency = profile?.preferredCurrency ?? 'NPR';

    const account = await this.prisma.account.create({
      data: {
        userId,
        name: dto.name.trim(),
        type: dto.type,
        customTypeName: dto.type === AccountType.CUSTOM ? trimmedCustomType : null,
        currency,
        openingBalance,
      },
    });

    return this.toAccountResponse(account, account.openingBalance);
  }

  async listAccounts(userId: string): Promise<AccountsListResponse> {
    const [profile, accounts] = await Promise.all([
      this.prisma.userProfile.findUnique({
        where: { userId },
        select: { preferredCurrency: true },
      }),
      this.prisma.account.findMany({
        where: { userId },
        orderBy: [{ createdAt: 'asc' }, { name: 'asc' }],
      }),
    ]);

    const deltas = await this.calculateBalancesForAccounts(
      userId,
      accounts.map((account) => account.id),
    );

    let totalBalance = ZERO_DECIMAL;
    const responseAccounts = accounts.map((account) => {
      const delta = deltas.get(account.id) ?? ZERO_DECIMAL;
      const currentBalance = account.openingBalance.plus(delta);
      totalBalance = totalBalance.plus(currentBalance);
      return this.toAccountResponse(account, currentBalance);
    });

    return {
      accounts: responseAccounts,
      totalBalance: formatMoneyDecimal(totalBalance),
      currency: profile?.preferredCurrency ?? 'NPR',
    };
  }

  async getAccountById(
    userId: string,
    accountId: string,
  ): Promise<AccountResponse> {
    const account = await this.findOwnedAccountOrThrow(userId, accountId);
    const deltas = await this.calculateBalancesForAccounts(userId, [account.id]);
    const currentBalance = account.openingBalance.plus(
      deltas.get(account.id) ?? ZERO_DECIMAL,
    );
    return this.toAccountResponse(account, currentBalance);
  }

  async findOwnedAccountOrThrow(
    userId: string,
    accountId: string,
    db: PrismaDbClient = this.prisma,
    notFoundMessage = 'Account not found.',
  ): Promise<AccountRow> {
    const account = await db.account.findFirst({
      where: {
        id: accountId,
        userId,
      },
    });

    if (!account) {
      throw new NotFoundException(notFoundMessage);
    }

    return account;
  }
}
