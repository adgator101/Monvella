import { Prisma, UserStatus } from '@monvella/database';
import type { UserProfileResponse } from '@monvella/contracts';
import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  displayName: string;
}

export interface AuthUserRecord {
  id: string;
  email: string;
  passwordHash: string;
  status: UserStatus;
  profile: UserProfileResponse;
}

interface UserWithProfileRow {
  id: string;
  email: string;
  passwordHash: string;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
  profile: {
    displayName: string;
    preferredCurrency: string;
    createdAt: Date;
    updatedAt: Date;
  } | null;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private toProfileResponse(user: UserWithProfileRow): UserProfileResponse {
    if (!user.profile) {
      throw new InternalServerErrorException(
        'User profile invariant violated.',
      );
    }

    return {
      id: user.id,
      email: user.email,
      displayName: user.profile.displayName,
      preferredCurrency: user.profile.preferredCurrency,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.profile.updatedAt.toISOString(),
    };
  }

  /**
   * Atomically creates a User identity and its initialized UserProfile.
   * Database FK + unique constraints enforce referential integrity; this transaction
   * guarantees no User is ever committed without an initialized UserProfile.
   */
  async createUserWithProfile(
    input: CreateUserInput,
  ): Promise<UserProfileResponse> {
    const normalizedEmail = this.normalizeEmail(input.email);
    const displayName = input.displayName.trim();

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        return tx.user.create({
          data: {
            email: normalizedEmail,
            passwordHash: input.passwordHash,
            profile: {
              create: {
                displayName,
                preferredCurrency: 'NPR',
              },
            },
          },
          include: {
            profile: true,
          },
        });
      });

      return this.toProfileResponse(created);
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('An account with this email already exists.');
      }
      throw error;
    }
  }

  async findAuthRecordByEmail(email: string): Promise<AuthUserRecord | null> {
    const normalizedEmail = this.normalizeEmail(email);
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { profile: true },
    });

    if (!user) {
      return null;
    }

    return {
      id: user.id,
      email: user.email,
      passwordHash: user.passwordHash,
      status: user.status,
      profile: this.toProfileResponse(user),
    };
  }

  async getOwnProfile(userId: string): Promise<UserProfileResponse> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('User account is not active.');
    }

    return this.toProfileResponse(user);
  }
}
