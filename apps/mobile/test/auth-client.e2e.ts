import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { HttpExceptionFilter } from '../../api/dist/common/filters/http-exception.filter.js';
import type { PrismaService as PrismaServiceType } from '../../api/dist/prisma/prisma.service.js';
import {
  ApiError,
  createApiClient,
  type StoredTokens,
} from '../src/services/api-client-core.ts';

function loadApiEnv(): void {
  const envPath = resolve(import.meta.dirname, '../../api/.env');
  const raw = readFileSync(envPath, 'utf8');
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed
      .slice(eqIndex + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function createMemoryTokenStore(initial: StoredTokens | null = null) {
  let current: StoredTokens | null = initial ? { ...initial } : null;
  let saveCount = 0;

  return {
    getTokens: async () => (current ? { ...current } : null),
    saveTokens: async (tokens: StoredTokens) => {
      current = { ...tokens };
      saveCount += 1;
    },
    clearTokens: async () => {
      current = null;
    },
    peek: () => current,
    getSaveCount: () => saveCount,
  };
}

describe('Mobile Auth Client <-> NestJS API (E2E)', () => {
  let app: INestApplication;
  let prisma: PrismaServiceType;
  let jwtService: JwtService;
  let baseUrl = '';

  const testEmail = `mobile.e2e.${Date.now()}@example.com`;
  const password = 'StrongPassword123!';
  const displayName = 'Mobile Test User';

  before(async () => {
    loadApiEnv();
    const [{ AppModule }, { PrismaService }] = await Promise.all([
      import('../../api/dist/app.module.js'),
      import('../../api/dist/prisma/prisma.service.js'),
    ]);

    app = await NestFactory.create(AppModule, { logger: false });
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.listen(0, '127.0.0.1');

    const address = app.getHttpServer().address();
    assert.ok(address && typeof address !== 'string');
    baseUrl = `http://127.0.0.1:${address.port}/v1`;

    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);
  });

  after(async () => {
    if (prisma) {
      await prisma.user.deleteMany({ where: { email: testEmail } });
    }
    if (app) {
      await app.close();
    }
  });

  it('registers, rejects duplicate email, logs in, and retrieves profile', async () => {
    const store = createMemoryTokenStore();
    const client = createApiClient({
      getBaseUrl: () => baseUrl,
      tokenStore: store,
    });

    const registered = await client.registerRequest({
      email: testEmail,
      password,
      displayName,
    });
    assert.equal(registered.user.email, testEmail);
    assert.equal(registered.user.preferredCurrency, 'NPR');

    await assert.rejects(
      () =>
        client.registerRequest({
          email: testEmail.toUpperCase(),
          password,
          displayName,
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 409,
    );

    await assert.rejects(
      () =>
        client.loginRequest({
          email: testEmail,
          password: 'WrongPassword123!',
        }),
      (err: unknown) => err instanceof ApiError && err.statusCode === 401,
    );

    const loggedIn = await client.loginRequest({ email: testEmail, password });
    await store.saveTokens({
      accessToken: loggedIn.accessToken,
      refreshToken: loggedIn.refreshToken,
    });

    const profile = await client.fetchMeRequest();
    assert.equal(profile.id, loggedIn.user.id);
    assert.equal(profile.displayName, displayName);
    assert.equal(profile.preferredCurrency, 'NPR');
  });

  it('restores session across app restart, auto-refreshes expired access token, and deduplicates concurrent 401 refreshes', async () => {
    const freshLogin = await createApiClient({
      getBaseUrl: () => baseUrl,
      tokenStore: createMemoryTokenStore(),
    }).loginRequest({ email: testEmail, password });

    const refreshClaims = jwtService.decode(freshLogin.refreshToken) as {
      sub: string;
      sid: string;
    };
    const expiredAccessToken = await jwtService.signAsync(
      { sub: refreshClaims.sub, sid: refreshClaims.sid, type: 'access' },
      { expiresIn: -10 },
    );

    // Simulate app relaunch with persisted SecureStore containing expired accessToken + valid refreshToken
    const relaunchedStore = createMemoryTokenStore({
      accessToken: expiredAccessToken,
      refreshToken: freshLogin.refreshToken,
    });
    let refreshedCallbackCount = 0;
    const relaunchedClient = createApiClient({
      getBaseUrl: () => baseUrl,
      tokenStore: relaunchedStore,
    });
    relaunchedClient.configureAuthSessionHandlers({
      onTokensRefreshed: () => {
        refreshedCallbackCount += 1;
      },
    });

    // Fire 3 concurrent protected calls -> single-flight lock must trigger ONLY 1 refresh
    const results = await Promise.all([
      relaunchedClient.fetchMeRequest(),
      relaunchedClient.fetchMeRequest(),
      relaunchedClient.fetchMeRequest(),
    ]);

    assert.equal(results.length, 3);
    for (const profile of results) {
      assert.equal(profile.email, testEmail);
    }
    assert.equal(refreshedCallbackCount, 1);
    assert.equal(relaunchedStore.getSaveCount(), 1);
    assert.notEqual(
      relaunchedStore.peek()?.refreshToken,
      freshLogin.refreshToken,
    );

    // Logout revokes the rotated session; subsequent refresh must fail & clear session
    await relaunchedClient.logoutRequest();
    const revokedRefreshToken = relaunchedStore.peek()!.refreshToken;
    await relaunchedStore.clearTokens();

    let sessionExpiredCalled = false;
    const postLogoutStore = createMemoryTokenStore({
      accessToken: expiredAccessToken,
      refreshToken: revokedRefreshToken,
    });
    const postLogoutClient = createApiClient({
      getBaseUrl: () => baseUrl,
      tokenStore: postLogoutStore,
    });
    postLogoutClient.configureAuthSessionHandlers({
      onSessionExpired: () => {
        sessionExpiredCalled = true;
      },
    });

    await assert.rejects(
      () => postLogoutClient.fetchMeRequest(),
      (err: unknown) => err instanceof ApiError && err.statusCode === 401,
    );
    assert.equal(sessionExpiredCalled, true);
    assert.equal(postLogoutStore.peek(), null);
  });

  it('reports network errors cleanly and preserves tokens when backend is unreachable', async () => {
    const store = createMemoryTokenStore({
      accessToken: 'existing.access.token',
      refreshToken: 'existing.refresh.token',
    });
    let sessionExpiredCalled = false;
    const offlineClient = createApiClient({
      getBaseUrl: () => 'http://127.0.0.1:1/v1',
      tokenStore: store,
    });
    offlineClient.configureAuthSessionHandlers({
      onSessionExpired: () => {
        sessionExpiredCalled = true;
      },
    });

    await assert.rejects(
      () => offlineClient.fetchMeRequest(),
      (err: unknown) =>
        err instanceof ApiError && err.isNetworkError && err.statusCode === 0,
    );
    assert.equal(sessionExpiredCalled, false);
    assert.notEqual(store.peek(), null);
  });
});
