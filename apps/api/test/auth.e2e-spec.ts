import 'reflect-metadata';
import type {
  AuthResponse,
  AuthTokensResponse,
  UserProfileResponse,
} from '@monvella/contracts';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

function assertNoSensitiveFields(payload: unknown): void {
  const serialized = JSON.stringify(payload);
  expect(serialized).not.toContain('passwordHash');
  expect(serialized).not.toContain('refreshTokenHash');
  expect(serialized).not.toContain('previousTokenHash');
}

describe('Auth & Users Foundation (E2E with PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jwtService: JwtService;

  const testRunId = Date.now();
  const rawEmail = `  E2E.User.${testRunId}@Example.COM `;
  const normalizedEmail = `e2e.user.${testRunId}@example.com`;
  const secondUserEmail = `e2e.other.${testRunId}@example.com`;
  const password = 'StrongPassword123!';
  const displayName = '  Aaditya E2E  ';

  let registeredUserId = '';
  let session1AccessToken = '';
  let session1RefreshToken = '';
  let session2AccessToken = '';
  let session2RefreshToken = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());

    const swaggerConfig = new DocumentBuilder()
      .setTitle('Monvella API')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document);

    await app.init();

    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: [normalizedEmail, secondUserEmail] } },
      });
    }
    if (app) {
      await app.close();
    }
  });

  it('keeps /v1/health public and exposes auth/users routes in Swagger', async () => {
    const healthRes = await request(app.getHttpServer())
      .get('/v1/health')
      .expect(200);
    expect(healthRes.body.status).toBe('ok');
    expect(healthRes.body.database).toBe('connected');

    const docsRes = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(docsRes.body.paths['/v1/auth/register']).toBeDefined();
    expect(docsRes.body.paths['/v1/auth/login']).toBeDefined();
    expect(docsRes.body.paths['/v1/auth/refresh']).toBeDefined();
    expect(docsRes.body.paths['/v1/auth/logout']).toBeDefined();
    expect(docsRes.body.paths['/v1/users/me']).toBeDefined();
  });

  it('registers a user atomically with normalized email and NPR currency', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: rawEmail,
        password,
        displayName,
      })
      .expect(201);

    const body = res.body as AuthResponse;
    assertNoSensitiveFields(body);
    expect(body.accessToken).toBeTruthy();
    expect(body.refreshToken).toContain('.');
    expect(body.expiresIn).toBeGreaterThan(0);
    expect(body.user.email).toBe(normalizedEmail);
    expect(body.user.displayName).toBe('Aaditya E2E');
    expect(body.user.preferredCurrency).toBe('NPR');

    registeredUserId = body.user.id;
    session1AccessToken = body.accessToken;
    session1RefreshToken = body.refreshToken;
  });

  it('rejects duplicate email registration (case-insensitive) with 409', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: normalizedEmail.toUpperCase(),
        password,
        displayName: 'Duplicate User',
      })
      .expect(409);

    expect(res.body.statusCode).toBe(409);
  });

  it('rejects invalid registration input and non-whitelisted properties with 400', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'not-an-email',
        password: 'short',
        displayName: 'A',
        role: 'ADMIN',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: 'blankpass@example.com',
        password: '        ',
        displayName: 'Valid Name',
      })
      .expect(400);
  });

  it('logs in with valid credentials and creates a second concurrent session', async () => {
    const res = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: normalizedEmail.toUpperCase(),
        password,
      })
      .expect(200);

    const body = res.body as AuthResponse;
    assertNoSensitiveFields(body);
    expect(body.user.id).toBe(registeredUserId);
    expect(body.accessToken).toBeTruthy();
    expect(body.refreshToken).not.toBe(session1RefreshToken);

    session2AccessToken = body.accessToken;
    session2RefreshToken = body.refreshToken;
  });

  it('rejects incorrect password and unknown email with identical 401 message', async () => {
    const wrongPassRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: normalizedEmail,
        password: 'WrongPassword123!',
      })
      .expect(401);

    const unknownEmailRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'nobody@example.com',
        password,
      })
      .expect(401);

    expect(wrongPassRes.body.message).toBe(unknownEmailRes.body.message);
  });

  it('rejects protected /v1/users/me without a token, with invalid token, with refresh token, and with expired token', async () => {
    await request(app.getHttpServer()).get('/v1/users/me').expect(401);

    await request(app.getHttpServer())
      .get('/v1/users/me')
      .set('Authorization', 'Bearer invalid.jwt.token')
      .expect(401);

    await request(app.getHttpServer())
      .get('/v1/users/me')
      .set('Authorization', `Bearer ${session1RefreshToken}`)
      .expect(401);

    const expiredToken = await jwtService.signAsync(
      {
        sub: registeredUserId,
        sid: '00000000-0000-0000-0000-000000000000',
        type: 'access',
      },
      { expiresIn: -10 },
    );

    await request(app.getHttpServer())
      .get('/v1/users/me')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);
  });

  it('retrieves own profile on GET /v1/users/me with valid token', async () => {
    const res = await request(app.getHttpServer())
      .get('/v1/users/me')
      .set('Authorization', `Bearer ${session1AccessToken}`)
      .expect(200);

    const profile = res.body as UserProfileResponse;
    assertNoSensitiveFields(profile);
    expect(profile.id).toBe(registeredUserId);
    expect(profile.email).toBe(normalizedEmail);
    expect(profile.displayName).toBe('Aaditya E2E');
    expect(profile.preferredCurrency).toBe('NPR');
  });

  it('rotates refresh token and revokes the session on reuse of the old refresh token', async () => {
    const firstRefreshRes = await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refreshToken: session1RefreshToken })
      .expect(200);

    const rotated = firstRefreshRes.body as AuthTokensResponse;
    assertNoSensitiveFields(rotated);
    expect(rotated.refreshToken).not.toBe(session1RefreshToken);
    expect(rotated.accessToken).toBeTruthy();

    // Replay the old (already rotated) refresh token -> must fail AND revoke the session
    await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refreshToken: session1RefreshToken })
      .expect(401);

    // The newer rotated token for compromised session 1 must also now be rejected
    await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refreshToken: rotated.refreshToken })
      .expect(401);

    // Concurrent session 2 remains unaffected and can still refresh
    const session2RefreshRes = await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refreshToken: session2RefreshToken })
      .expect(200);
    session2RefreshToken = (session2RefreshRes.body as AuthTokensResponse)
      .refreshToken;
  });

  it('prevents retrieving another user profile via client-supplied identifiers', async () => {
    const otherRes = await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({
        email: secondUserEmail,
        password,
        displayName: 'Other User',
      })
      .expect(201);

    const otherBody = otherRes.body as AuthResponse;

    const meRes = await request(app.getHttpServer())
      .get(`/v1/users/me?userId=${registeredUserId}`)
      .set('Authorization', `Bearer ${otherBody.accessToken}`)
      .expect(200);

    expect((meRes.body as UserProfileResponse).id).toBe(otherBody.user.id);
    expect((meRes.body as UserProfileResponse).id).not.toBe(registeredUserId);

    await request(app.getHttpServer())
      .get(`/v1/users/${registeredUserId}`)
      .set('Authorization', `Bearer ${otherBody.accessToken}`)
      .expect(404);
  });

  it('logs out session 2 and rejects refresh attempts afterward', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/logout')
      .set('Authorization', `Bearer ${session2AccessToken}`)
      .expect(204);

    await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .send({ refreshToken: session2RefreshToken })
      .expect(401);
  });
});
