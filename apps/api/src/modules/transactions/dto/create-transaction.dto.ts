import { TransactionType } from '@monvella/database';
import type { CreateTransactionRequest } from '@monvella/contracts';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { MONEY_STRING_REGEX } from '../../../common/money/money.utils.js';

export class CreateTransactionDto implements CreateTransactionRequest {
  @ApiProperty({ enum: TransactionType, example: TransactionType.EXPENSE })
  @IsEnum(TransactionType)
  type!: TransactionType;

  @ApiProperty({
    format: 'uuid',
    description:
      'Account for INCOME/EXPENSE transactions, or source account for TRANSFER transactions.',
  })
  @IsUUID()
  accountId!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Destination account ID. Required for TRANSFER and forbidden for INCOME/EXPENSE.',
  })
  @IsOptional()
  @IsUUID()
  destinationAccountId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Optional category ID for INCOME/EXPENSE (defaults to system Uncategorised when omitted). Forbidden for TRANSFER.',
  })
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiProperty({
    example: '150.00',
    description:
      'Strictly positive transaction amount serialized as a decimal string (up to 2 decimal places).',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(MONEY_STRING_REGEX, {
    message:
      'amount must be a positive decimal string with up to 2 decimal places.',
  })
  amount!: string;

  @ApiProperty({
    example: '2026-12-19',
    description:
      'ISO-8601 date (`YYYY-MM-DD`) or date-time string when the transaction occurred.',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  occurredAt!: string;

  @ApiPropertyOptional({ example: 'Momo lunch', maxLength: 160 })
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  description?: string;

  @ApiPropertyOptional({ example: 'Lunch with classmates', maxLength: 1000 })
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
