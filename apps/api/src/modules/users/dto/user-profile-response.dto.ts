import type { UserProfileResponse } from '@monvella/contracts';
import { ApiProperty } from '@nestjs/swagger';

export class UserProfileResponseDto implements UserProfileResponse {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'user@example.com' })
  email!: string;

  @ApiProperty({ example: 'Aaditya Thapa' })
  displayName!: string;

  @ApiProperty({ example: 'NPR' })
  preferredCurrency!: string;

  @ApiProperty({ format: 'date-time' })
  createdAt!: string;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}
