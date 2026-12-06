import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import type {
  AccessTokenPayload,
  RefreshTokenPayload,
} from '../../common/auth/auth.types.js';
import { hashArgon2id, verifyArgon2id } from './argon2.helper.js';

@Injectable()
export class TokenService {
  readonly accessExpiresInSeconds: number;
  readonly refreshTokenTtlDays: number;
  private readonly refreshSecret: string;

  constructor(
    private readonly jwtService: JwtService,
    configService: ConfigService,
  ) {
    this.accessExpiresInSeconds = Number(
      configService.get<string>('JWT_ACCESS_EXPIRES_IN_SECONDS', '900'),
    );
    this.refreshTokenTtlDays = Number(
      configService.get<string>('REFRESH_TOKEN_TTL_DAYS', '30'),
    );
    this.refreshSecret = configService.getOrThrow<string>('JWT_REFRESH_SECRET');
  }

  async signAccessToken(userId: string, sessionId: string): Promise<string> {
    return this.jwtService.signAsync({
      sub: userId,
      sid: sessionId,
      type: 'access',
    });
  }

  async verifyAccessToken(token: string): Promise<AccessTokenPayload> {
    const payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token);
    if (
      payload.type !== 'access' ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      typeof payload.sid !== 'string' ||
      payload.sid.length === 0
    ) {
      throw new Error('Invalid access token claims.');
    }
    return payload;
  }

  async createRefreshToken(
    userId: string,
    sessionId: string,
  ): Promise<{ refreshToken: string; refreshTokenHash: string }> {
    const refreshToken = await this.jwtService.signAsync(
      {
        sub: userId,
        sid: sessionId,
        jti: randomUUID(),
        type: 'refresh',
      },
      {
        secret: this.refreshSecret,
        expiresIn: this.refreshTokenTtlDays * 24 * 60 * 60,
      },
    );

    return {
      refreshToken,
      refreshTokenHash: await hashArgon2id(refreshToken),
    };
  }

  async verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
    const payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
      token,
      { secret: this.refreshSecret },
    );
    if (
      payload.type !== 'refresh' ||
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      typeof payload.sid !== 'string' ||
      payload.sid.length === 0 ||
      typeof payload.jti !== 'string' ||
      payload.jti.length === 0
    ) {
      throw new Error('Invalid refresh token claims.');
    }
    return payload;
  }

  verifyRefreshTokenHash(token: string, storedHash: string): Promise<boolean> {
    return verifyArgon2id(token, storedHash);
  }

  computeRefreshExpiry(from = new Date()): Date {
    return new Date(
      from.getTime() + this.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
    );
  }
}
