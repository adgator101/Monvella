import { AccountType } from '@monvella/database';
import type { CreateAccountRequest } from '@monvella/contracts';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MONEY_STRING_REGEX } from '../../../common/money/money.utils.js';

export class CreateAccountDto implements CreateAccountRequest {
  @ApiProperty({ example: 'Main Cash Wallet', minLength: 1, maxLength: 80 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ enum: AccountType, example: AccountType.CASH })
  @IsEnum(AccountType)
  type!: AccountType;

  @ApiPropertyOptional({
    example: 'Cooperative Savings',
    maxLength: 50,
    description: 'Required when type is CUSTOM; must be omitted otherwise.',
  })
  @Transform(({ value }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  customTypeName?: string;

  @ApiProperty({
    example: '5000.00',
    description:
      'Non-negative opening balance serialized as a decimal string (up to 2 decimal places).',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Matches(MONEY_STRING_REGEX, {
    message:
      'openingBalance must be a non-negative decimal string with up to 2 decimal places.',
  })
  openingBalance!: string;
}
