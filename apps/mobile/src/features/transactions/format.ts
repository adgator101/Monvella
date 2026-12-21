import type { AccountType, TransactionResponse } from '@monvella/contracts';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  CASH: 'Cash',
  BANK: 'Bank',
  DIGITAL_WALLET: 'Digital Wallet',
  CUSTOM: 'Custom',
};

export function getAccountTypeDisplay(
  type: AccountType,
  customTypeName: string | null,
): string {
  if (type === 'CUSTOM' && customTypeName) {
    return customTypeName;
  }
  return ACCOUNT_TYPE_LABELS[type];
}

export function toDateInputString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isSameUtcOrLocalDay(iso: string, ref: Date): boolean {
  const dateOnly = iso.slice(0, 10);
  return dateOnly === toDateInputString(ref);
}

export function formatTransactionDayHeader(dateKey: string): string {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (dateKey === toDateInputString(today)) {
    return 'Today';
  }
  if (dateKey === toDateInputString(yesterday)) {
    return 'Yesterday';
  }

  const parsed = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dateKey;
  }
  return parsed.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year:
      parsed.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}

export function formatTransactionShortDate(iso: string): string {
  const dateKey = iso.slice(0, 10);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (dateKey === toDateInputString(today)) {
    return 'Today';
  }
  if (dateKey === toDateInputString(yesterday)) {
    return 'Yesterday';
  }

  const parsed = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return dateKey;
  }
  return parsed.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  });
}

export interface TransactionDateGroup {
  dateKey: string;
  label: string;
  items: TransactionResponse[];
}

export function groupTransactionsByDate(
  transactions: TransactionResponse[],
): TransactionDateGroup[] {
  const map = new Map<string, TransactionResponse[]>();
  for (const tx of transactions) {
    const key = tx.occurredAt.slice(0, 10);
    const list = map.get(key) ?? [];
    list.push(tx);
    map.set(key, list);
  }

  return Array.from(map.entries()).map(([dateKey, items]) => ({
    dateKey,
    label: formatTransactionDayHeader(dateKey),
    items,
  }));
}
