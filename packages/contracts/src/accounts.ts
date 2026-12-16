export type AccountType = 'CASH' | 'BANK' | 'DIGITAL_WALLET' | 'CUSTOM';

export interface CreateAccountRequest {
  name: string;
  type: AccountType;
  customTypeName?: string;
  openingBalance: string;
}

export interface AccountResponse {
  id: string;
  name: string;
  type: AccountType;
  customTypeName: string | null;
  currency: string;
  openingBalance: string;
  currentBalance: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountsListResponse {
  accounts: AccountResponse[];
  totalBalance: string;
  currency: string;
}
