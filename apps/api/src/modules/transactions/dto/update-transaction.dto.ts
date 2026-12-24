import { TransactionType } from '@monvella/database';
import type { UpdateTransactionRequest } from '@monvella/contracts';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { MONEY_STRING_REGEX } from '../../../common/money/money.utils.js';

export class UpdateTransactionDto implements UpdateTransactionRequest {
  @ApiPropertyOptional({ enum: TransactionType, example: TransactionType.EXPENSE })
  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(TransactionType)
  type?: TransactionType;

  @ApiPropertyOptional({
    format: 'uuid',
    description:
      'Account for INCOME/EXPENSE transactions, or source account for TRANSFER transactions.',
  })
  @ValidateIf((_, value) => value !== undefined)
  @IsUUID()
  accountId?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Destination account ID. Required for TRANSFER and cleared/forbidden (non-null) for INCOME/EXPENSE.',
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsUUID()
  destinationAccountId?: string | null;

  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    description:
      'Optional category ID for INCOME/EXPENSE (passing null resets to system Uncategorised). Forbidden (non-null) for TRANSFER.',
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsUUID()
  categoryId?: string | null;

  @ApiPropertyOptional({
    example: '250.00',
    description:
      'Strictly positive transaction amount serialized as a decimal string (up to 2 decimal places).',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @Matches(MONEY_STRING_REGEX, {
    message:
      'amount must be a positive decimal string with up to 2 decimal places.',
  })
  amount?: string;

  @ApiPropertyOptional({
    example: '2026-12-20',
    description:
      'ISO-8601 date (`YYYY-MM-DD`) or date-time string when the transaction occurred.',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  occurredAt?: string;

  @ApiPropertyOptional({
    example: 'Updated description',
    maxLength: 160,
    nullable: true,
  })
  @Transform(({ value }) => {
    if (value === undefined || value === null) return value;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(160)
  description?: string | null;

  @ApiPropertyOptional({
    example: 'Updated note',
    maxLength: 1000,
    nullable: true,
  })
  @Transform(({ value }) => {
    if (value === undefined || value === null) return value;
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}
