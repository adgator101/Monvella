import type { AuthResponse, AuthTokensResponse } from '@monvella/contracts';
import { ApiProperty } from '@nestjs/swagger';
import { UserProfileResponseDto } from '../../users/dto/user-profile-response.dto.js';

export class AuthTokensResponseDto implements AuthTokensResponse {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ example: 900 })
  expiresIn!: number;

  @ApiProperty()
  refreshToken!: string;
}

export class AuthResponseDto
  extends AuthTokensResponseDto
  implements AuthResponse
{
  @ApiProperty({ type: UserProfileResponseDto })
  user!: UserProfileResponseDto;
}
