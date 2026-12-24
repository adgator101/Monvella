import type { AccountType } from './accounts.ts';
import type { CategoryType } from './categories.ts';

export type TransactionType = 'INCOME' | 'EXPENSE' | 'TRANSFER';

export interface CreateTransactionRequest {
  type: TransactionType;
  accountId: string;
  destinationAccountId?: string;
  categoryId?: string;
  amount: string;
  occurredAt: string;
  description?: string;
  notes?: string;
}

export interface UpdateTransactionRequest {
  type?: TransactionType;
  accountId?: string;
  destinationAccountId?: string | null;
  categoryId?: string | null;
  amount?: string;
  occurredAt?: string;
  description?: string | null;
  notes?: string | null;
}

export interface TransactionAccountSummary {
  id: string;
  name: string;
  type: AccountType;
  customTypeName: string | null;
  currency: string;
}

export interface TransactionCategorySummary {
  id: string;
  name: string;
  type: CategoryType;
  parentId: string | null;
  parentName: string | null;
  isSystem: boolean;
  isUncategorised: boolean;
  iconKey: string | null;
}

export interface TransactionResponse {
  id: string;
  type: TransactionType;
  amount: string;
  currency: string;
  occurredAt: string;
  description: string | null;
  notes: string | null;
  account: TransactionAccountSummary;
  destinationAccount: TransactionAccountSummary | null;
  category: TransactionCategorySummary | null;
  voidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
