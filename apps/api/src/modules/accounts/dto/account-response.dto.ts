import { AccountType } from '@monvella/database';
import type {
  AccountResponse,
  AccountsListResponse,
} from '@monvella/contracts';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AccountResponseDto implements AccountResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'Main Cash Wallet' })
  name!: string;

  @ApiProperty({ enum: AccountType, example: AccountType.CASH })
  type!: AccountType;

  @ApiPropertyOptional({ example: 'Cooperative Savings', nullable: true })
  customTypeName!: string | null;

  @ApiProperty({ example: 'NPR' })
  currency!: string;

  @ApiProperty({ example: '5000.00' })
  openingBalance!: string;

  @ApiProperty({ example: '6250.50' })
  currentBalance!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class AccountsListResponseDto implements AccountsListResponse {
  @ApiProperty({ type: [AccountResponseDto] })
  accounts!: AccountResponseDto[];

  @ApiProperty({ example: '16250.50' })
  totalBalance!: string;

  @ApiProperty({ example: 'NPR' })
  currency!: string;
}
