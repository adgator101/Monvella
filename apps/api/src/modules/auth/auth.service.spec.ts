import 'reflect-metadata';
import { jest } from '@jest/globals';
import { UserStatus } from '@monvella/database';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

describe('AuthService (ESM & Rotation unit tests)', () => {
  const jwtAccessSecret = 'unit-test-jwt-secret-at-least-32-chars-long';
  const jwtRefreshSecret = 'unit-test-refresh-secret-at-least-32-chars';

  async function buildTestContext(
    prismaMock: Record<string, unknown>,
    usersMock: Record<string, unknown>,
  ) {
    const moduleRef = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: jwtAccessSecret,
          signOptions: { expiresIn: 900 },
        }),
      ],
      providers: [
        AuthService,
        PasswordService,
        TokenService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, defaultValue?: string) =>
              key === 'JWT_REFRESH_SECRET' ? jwtRefreshSecret : defaultValue,
            getOrThrow: (key: string) => {
              if (key === 'JWT_REFRESH_SECRET') {
                return jwtRefreshSecret;
              }
              throw new Error(`Missing config key: ${key}`);
            },
          },
        },
        { provide: PrismaService, useValue: prismaMock },
        { provide: UsersService, useValue: usersMock },
      ],
    }).compile();

    return {
      authService: moduleRef.get(AuthService),
      tokenService: moduleRef.get(TokenService),
      passwordService: moduleRef.get(PasswordService),
    };
  }

  it('registers a user, hashes the password, creates a session, and returns JWT tokens', async () => {
    const createdSession = jest.fn<() => Promise<unknown>>().mockResolvedValue({});
    const createUserWithProfile = jest.fn<() => Promise<unknown>>().mockResolvedValue({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'test@example.com',
      displayName: 'Test User',
      preferredCurrency: 'NPR',
      createdAt: '2026-12-05T00:00:00.000Z',
      updatedAt: '2026-12-05T00:00:00.000Z',
    });

    const { authService, tokenService } = await buildTestContext(
      { authSession: { create: createdSession } },
      { createUserWithProfile },
    );

    const result = await authService.register({
      email: 'Test@Example.com',
      password: 'Password123!',
      displayName: 'Test User',
    });

    expect(result.accessToken).toBeDefined();
    expect(result.refreshToken).toBeDefined();
    expect(result.expiresIn).toBe(900);
    expect(result.user.email).toBe('test@example.com');
    expect(createdSession).toHaveBeenCalledTimes(1);

    const accessPayload = await tokenService.verifyAccessToken(result.accessToken);
    expect(accessPayload.sub).toBe('11111111-1111-1111-1111-111111111111');
    expect(accessPayload.type).toBe('access');

    const refreshPayload = await tokenService.verifyRefreshToken(result.refreshToken);
    expect(refreshPayload.sub).toBe('11111111-1111-1111-1111-111111111111');
    expect(refreshPayload.sid).toBe(accessPayload.sid);
    expect(refreshPayload.type).toBe('refresh');
  });

  it('revokes the session and throws UnauthorizedException on rotated refresh token reuse', async () => {
    const userId = '11111111-1111-1111-1111-111111111111';
    const sessionId = '22222222-2222-2222-2222-222222222222';
    const findUnique = jest.fn<() => Promise<unknown>>();
    const updateMany = jest.fn<() => Promise<unknown>>().mockResolvedValue({ count: 1 });

    const { authService, tokenService } = await buildTestContext(
      { authSession: { findUnique, updateMany } },
      {},
    );

    const oldToken = await tokenService.createRefreshToken(userId, sessionId);
    const currentToken = await tokenService.createRefreshToken(userId, sessionId);

    findUnique.mockResolvedValue({
      id: sessionId,
      userId,
      refreshTokenHash: currentToken.refreshTokenHash,
      previousTokenHash: oldToken.refreshTokenHash,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: { status: UserStatus.ACTIVE },
    });

    await expect(
      authService.refresh({ refreshToken: oldToken.refreshToken }),
    ).rejects.toThrow(UnauthorizedException);

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: sessionId, revokedAt: null },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      }),
    );
  });

  it('rejects concurrent rotation when conditional updateMany returns count 0', async () => {
    const userId = '11111111-1111-1111-1111-111111111111';
    const sessionId = '33333333-3333-3333-3333-333333333333';
    const findUnique = jest.fn<() => Promise<unknown>>();
    const updateMany = jest.fn<() => Promise<unknown>>().mockResolvedValue({ count: 0 });

    const { authService, tokenService } = await buildTestContext(
      { authSession: { findUnique, updateMany } },
      {},
    );

    const token = await tokenService.createRefreshToken(userId, sessionId);
    findUnique.mockResolvedValue({
      id: sessionId,
      userId,
      refreshTokenHash: token.refreshTokenHash,
      previousTokenHash: null,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: { status: UserStatus.ACTIVE },
    });

    await expect(
      authService.refresh({ refreshToken: token.refreshToken }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
