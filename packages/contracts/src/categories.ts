export type CategoryType = 'INCOME' | 'EXPENSE';

export interface CreateCategoryRequest {
  name: string;
  type: CategoryType;
  parentId?: string;
  iconKey?: string;
}

export interface CategoryResponse {
  id: string;
  name: string;
  type: CategoryType;
  parentId: string | null;
  isSystem: boolean;
  isUncategorised: boolean;
  iconKey: string | null;
  createdAt: string;
  updatedAt: string;
  subcategories: CategoryResponse[];
}

export interface CategorySubcategorySummaryResponse {
  categoryId: string;
  categoryName: string;
  iconKey: string | null;
  amount: string;
  transactionCount: number;
}

export interface CategorySummaryItemResponse {
  categoryId: string;
  categoryName: string;
  type: CategoryType;
  isSystem: boolean;
  isUncategorised: boolean;
  iconKey: string | null;
  directAmount: string;
  totalAmount: string;
  transactionCount: number;
  subcategories: CategorySubcategorySummaryResponse[];
}

export interface CategorySummaryResponse {
  type: CategoryType;
  currency: string;
  totalAmount: string;
  categories: CategorySummaryItemResponse[];
}
