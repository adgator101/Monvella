import { CategoryType } from '@monvella/database';
import type {
  CategoryResponse,
  CategorySubcategorySummaryResponse,
  CategorySummaryItemResponse,
  CategorySummaryResponse,
} from '@monvella/contracts';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CategoryResponseDto implements CategoryResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Food' })
  name!: string;

  @ApiProperty({ enum: CategoryType, example: CategoryType.EXPENSE })
  type!: CategoryType;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentId!: string | null;

  @ApiProperty({ example: true })
  isSystem!: boolean;

  @ApiProperty({ example: false })
  isUncategorised!: boolean;

  @ApiPropertyOptional({ example: 'food', nullable: true })
  iconKey!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: () => [CategoryResponseDto] })
  subcategories!: CategoryResponseDto[];
}

export class CategorySubcategorySummaryResponseDto
  implements CategorySubcategorySummaryResponse
{
  @ApiProperty({ format: 'uuid' })
  categoryId!: string;

  @ApiProperty({ example: 'Groceries' })
  categoryName!: string;

  @ApiPropertyOptional({ example: 'food', nullable: true })
  iconKey!: string | null;

  @ApiProperty({ example: '1850.00' })
  amount!: string;

  @ApiProperty({ example: 2 })
  transactionCount!: number;
}

export class CategorySummaryItemResponseDto
  implements CategorySummaryItemResponse
{
  @ApiProperty({ format: 'uuid' })
  categoryId!: string;

  @ApiProperty({ example: 'Food' })
  categoryName!: string;

  @ApiProperty({ enum: CategoryType, example: CategoryType.EXPENSE })
  type!: CategoryType;

  @ApiProperty({ example: true })
  isSystem!: boolean;

  @ApiProperty({ example: false })
  isUncategorised!: boolean;

  @ApiPropertyOptional({ example: 'food', nullable: true })
  iconKey!: string | null;

  @ApiProperty({ example: '150.00' })
  directAmount!: string;

  @ApiProperty({ example: '2000.00' })
  totalAmount!: string;

  @ApiProperty({ example: 3 })
  transactionCount!: number;

  @ApiProperty({ type: [CategorySubcategorySummaryResponseDto] })
  subcategories!: CategorySubcategorySummaryResponseDto[];
}

export class CategorySummaryResponseDto implements CategorySummaryResponse {
  @ApiProperty({ enum: CategoryType, example: CategoryType.EXPENSE })
  type!: CategoryType;

  @ApiProperty({ example: 'NPR' })
  currency!: string;

  @ApiProperty({ example: '2000.00' })
  totalAmount!: string;

  @ApiProperty({ type: [CategorySummaryItemResponseDto] })
  categories!: CategorySummaryItemResponseDto[];
}
