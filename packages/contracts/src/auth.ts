import type { UserProfileResponse } from './users.ts';

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}

export interface AuthTokensResponse {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokensResponse {
  user: UserProfileResponse;
}
