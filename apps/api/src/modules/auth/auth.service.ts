import type { AuthResponse, AuthTokensResponse } from '@monvella/contracts';
import { UserStatus } from '@monvella/database';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  AuthenticatedUser,
  RefreshTokenPayload,
} from '../../common/auth/auth.types.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UsersService } from '../users/users.service.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RefreshTokenDto } from './dto/refresh-token.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';
const INVALID_REFRESH_TOKEN_MESSAGE = 'Invalid or expired refresh token.';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResponse> {
    const passwordHash = await this.passwordService.hashPassword(dto.password);
    const user = await this.usersService.createUserWithProfile({
      email: dto.email,
      passwordHash,
      displayName: dto.displayName,
    });

    const tokens = await this.createSessionTokens(user.id);
    return {
      ...tokens,
      user,
    };
  }

  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.usersService.findAuthRecordByEmail(dto.email);
    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const passwordValid = await this.passwordService.verifyPassword(
      dto.password,
      user.passwordHash,
    );
    if (!passwordValid) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const tokens = await this.createSessionTokens(user.id);
    return {
      ...tokens,
      user: user.profile,
    };
  }

  async refresh(dto: RefreshTokenDto): Promise<AuthTokensResponse> {
    let payload: RefreshTokenPayload;
    try {
      payload = await this.tokenService.verifyRefreshToken(dto.refreshToken);
    } catch {
      throw new UnauthorizedException(INVALID_REFRESH_TOKEN_MESSAGE);
    }

    const now = new Date();
    const session = await this.prisma.authSession.findUnique({
      where: { id: payload.sid },
      include: {
        user: {
          select: { status: true },
        },
      },
    });

    if (
      !session ||
      session.userId !== payload.sub ||
      session.user.status !== UserStatus.ACTIVE ||
      session.revokedAt !== null ||
      session.expiresAt <= now
    ) {
      throw new UnauthorizedException(INVALID_REFRESH_TOKEN_MESSAGE);
    }

    // Commit session revocation before throwing if a previously rotated token is replayed.
    if (
      session.previousTokenHash &&
      (await this.tokenService.verifyRefreshTokenHash(
        dto.refreshToken,
        session.previousTokenHash,
      ))
    ) {
      await this.prisma.authSession.updateMany({
        where: { id: session.id, revokedAt: null },
        data: { revokedAt: now },
      });
      throw new UnauthorizedException(INVALID_REFRESH_TOKEN_MESSAGE);
    }

    const tokenMatches = await this.tokenService.verifyRefreshTokenHash(
      dto.refreshToken,
      session.refreshTokenHash,
    );
    if (!tokenMatches) {
      throw new UnauthorizedException(INVALID_REFRESH_TOKEN_MESSAGE);
    }

    const { refreshToken: nextRefreshToken, refreshTokenHash: nextHash } =
      await this.tokenService.createRefreshToken(session.userId, session.id);
    const nextExpiresAt = this.tokenService.computeRefreshExpiry(now);

    // Atomic conditional rotation prevents concurrent requests from minting conflicting tokens.
    const rotated = await this.prisma.authSession.updateMany({
      where: {
        id: session.id,
        revokedAt: null,
        expiresAt: { gt: now },
        refreshTokenHash: session.refreshTokenHash,
      },
      data: {
        previousTokenHash: session.refreshTokenHash,
        refreshTokenHash: nextHash,
        expiresAt: nextExpiresAt,
        lastUsedAt: now,
      },
    });

    if (rotated.count !== 1) {
      throw new UnauthorizedException(INVALID_REFRESH_TOKEN_MESSAGE);
    }

    const accessToken = await this.tokenService.signAccessToken(
      session.userId,
      session.id,
    );

    return {
      accessToken,
      expiresIn: this.tokenService.accessExpiresInSeconds,
      refreshToken: nextRefreshToken,
    };
  }

  async logout(user: AuthenticatedUser): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: {
        id: user.sessionId,
        userId: user.userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  private async createSessionTokens(
    userId: string,
  ): Promise<AuthTokensResponse> {
    const sessionId = randomUUID();
    const now = new Date();
    const { refreshToken, refreshTokenHash } =
      await this.tokenService.createRefreshToken(userId, sessionId);

    await this.prisma.authSession.create({
      data: {
        id: sessionId,
        userId,
        refreshTokenHash,
        expiresAt: this.tokenService.computeRefreshExpiry(now),
      },
    });

    const accessToken = await this.tokenService.signAccessToken(
      userId,
      sessionId,
    );

    return {
      accessToken,
      expiresIn: this.tokenService.accessExpiresInSeconds,
      refreshToken,
    };
  }
}
