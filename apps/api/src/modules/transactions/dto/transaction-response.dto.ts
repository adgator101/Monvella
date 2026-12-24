import { AccountType, CategoryType, TransactionType } from '@monvella/database';
import type {
  TransactionAccountSummary,
  TransactionCategorySummary,
  TransactionResponse,
} from '@monvella/contracts';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TransactionAccountSummaryDto implements TransactionAccountSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Cash' })
  name!: string;

  @ApiProperty({ enum: AccountType, example: AccountType.CASH })
  type!: AccountType;

  @ApiPropertyOptional({ example: null, nullable: true })
  customTypeName!: string | null;

  @ApiProperty({ example: 'NPR' })
  currency!: string;
}

export class TransactionCategorySummaryDto implements TransactionCategorySummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Groceries' })
  name!: string;

  @ApiProperty({ enum: CategoryType, example: CategoryType.EXPENSE })
  type!: CategoryType;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  parentId!: string | null;

  @ApiPropertyOptional({ example: 'Food', nullable: true })
  parentName!: string | null;

  @ApiProperty({ example: true })
  isSystem!: boolean;

  @ApiProperty({ example: false })
  isUncategorised!: boolean;

  @ApiPropertyOptional({ example: 'food', nullable: true })
  iconKey!: string | null;
}

export class TransactionResponseDto implements TransactionResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: TransactionType, example: TransactionType.EXPENSE })
  type!: TransactionType;

  @ApiProperty({ example: '150.00' })
  amount!: string;

  @ApiProperty({ example: 'NPR' })
  currency!: string;

  @ApiProperty({ format: 'date-time' })
  occurredAt!: string;

  @ApiPropertyOptional({ example: 'Momo lunch', nullable: true })
  description!: string | null;

  @ApiPropertyOptional({ example: 'Lunch with classmates', nullable: true })
  notes!: string | null;

  @ApiProperty({ type: TransactionAccountSummaryDto })
  account!: TransactionAccountSummaryDto;

  @ApiPropertyOptional({ type: TransactionAccountSummaryDto, nullable: true })
  destinationAccount!: TransactionAccountSummaryDto | null;

  @ApiPropertyOptional({ type: TransactionCategorySummaryDto, nullable: true })
  category!: TransactionCategorySummaryDto | null;

  @ApiPropertyOptional({
    format: 'date-time',
    nullable: true,
    description:
      'Timestamp when the transaction was voided, or null if active.',
  })
  voidedAt!: string | null;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}
