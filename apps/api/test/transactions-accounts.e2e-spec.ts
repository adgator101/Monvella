import 'reflect-metadata';
import type {
  AccountResponse,
  AccountsListResponse,
  AuthResponse,
  CategoryResponse,
  CategorySummaryResponse,
  TransactionResponse,
} from '@monvella/contracts';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('Transactions, Accounts & Categories Increment 1 (E2E with PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const testRunId = Date.now();
  const userAEmail = `tx.e2e.a.${testRunId}@example.com`;
  const userBEmail = `tx.e2e.b.${testRunId}@example.com`;
  const password = 'StrongPassword123!';

  let userAId = '';
  let userAToken = '';
  let userBId = '';
  let userBToken = '';

  let cash1Id = '';
  let cash2Id = '';
  let bankId = '';
  let walletId = '';
  let customAccountId = '';
  let userBAccountId = '';

  let foodCategoryId = '';
  let groceriesSubId = '';
  let salaryCategoryId = '';
  let expenseUncategorisedId = '';
  let incomeUncategorisedId = '';
  let userACustomExpenseParentId = '';
  let userACustomExpenseSubId = '';
  let userACustomIncomeCatId = '';

  let incomeTxId = '';
  let expenseTxId = '';
  let transferTxId = '';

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

    const resA = await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({ email: userAEmail, password, displayName: 'User A' })
      .expect(201);
    const bodyA = resA.body as AuthResponse;
    userAId = bodyA.user.id;
    userAToken = bodyA.accessToken;

    const resB = await request(app.getHttpServer())
      .post('/v1/auth/register')
      .send({ email: userBEmail, password, displayName: 'User B' })
      .expect(201);
    const bodyB = resB.body as AuthResponse;
    userBId = bodyB.user.id;
    userBToken = bodyB.accessToken;
  });

  afterAll(async () => {
    if (prisma) {
      const userIds = [userAId, userBId].filter(Boolean);
      if (userIds.length > 0) {
        await prisma.transaction.deleteMany({
          where: { userId: { in: userIds } },
        });
        await prisma.account.deleteMany({
          where: { userId: { in: userIds } },
        });
        await prisma.category.deleteMany({
          where: { userId: { in: userIds } },
        });
        await prisma.user.deleteMany({
          where: { id: { in: userIds } },
        });
      }
    }
    if (app) {
      await app.close();
    }
  });

  it('documents Increment 1 routes in Swagger and requires authentication', async () => {
    const docsRes = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);

    expect(docsRes.body.paths['/v1/accounts']).toBeDefined();
    expect(docsRes.body.paths['/v1/accounts/{id}']).toBeDefined();
    expect(docsRes.body.paths['/v1/categories']).toBeDefined();
    expect(docsRes.body.paths['/v1/categories/summary']).toBeDefined();
    expect(docsRes.body.paths['/v1/categories/{id}']).toBeDefined();
    expect(docsRes.body.paths['/v1/transactions']).toBeDefined();
    expect(docsRes.body.paths['/v1/transactions/{id}']).toBeDefined();
    expect(docsRes.body.paths['/v1/transactions/{id}'].patch).toBeDefined();
    expect(docsRes.body.paths['/v1/transactions/{id}/void']?.post).toBeDefined();

    await request(app.getHttpServer()).get('/v1/accounts').expect(401);
    await request(app.getHttpServer()).get('/v1/categories').expect(401);
    await request(app.getHttpServer()).get('/v1/transactions').expect(401);
  });

  it('creates predefined, custom, and multiple same-type accounts with opening balances', async () => {
    const createAccount = async (
      token: string,
      payload: Record<string, unknown>,
    ) => {
      const res = await request(app.getHttpServer())
        .post('/v1/accounts')
        .set('Authorization', `Bearer ${token}`)
        .send(payload)
        .expect(201);
      return res.body as AccountResponse;
    };

    const cash1 = await createAccount(userAToken, {
      name: 'Daily Cash',
      type: 'CASH',
      openingBalance: '1000.00',
    });
    const cash2 = await createAccount(userAToken, {
      name: 'Emergency Cash',
      type: 'CASH',
      openingBalance: '500.50',
    });
    const bank = await createAccount(userAToken, {
      name: 'Nabil Bank',
      type: 'BANK',
      openingBalance: '10000.00',
    });
    const wallet = await createAccount(userAToken, {
      name: 'eSewa',
      type: 'DIGITAL_WALLET',
      openingBalance: '250.25',
    });
    const custom = await createAccount(userAToken, {
      name: 'Ward Cooperative',
      type: 'CUSTOM',
      customTypeName: 'Cooperative Savings',
      openingBalance: '0',
    });
    const userBAcc = await createAccount(userBToken, {
      name: 'User B Bank',
      type: 'BANK',
      openingBalance: '9000.00',
    });

    cash1Id = cash1.id;
    cash2Id = cash2.id;
    bankId = bank.id;
    walletId = wallet.id;
    customAccountId = custom.id;
    userBAccountId = userBAcc.id;

    expect(cash1.currentBalance).toBe('1000.00');
    expect(cash2.type).toBe('CASH');
    expect(custom.customTypeName).toBe('Cooperative Savings');
    expect(custom.openingBalance).toBe('0.00');

    const listRes = await request(app.getHttpServer())
      .get('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const listBody = listRes.body as AccountsListResponse;
    expect(listBody.accounts).toHaveLength(5);
    expect(listBody.totalBalance).toBe('11750.75');

    // Validation rejections
    await request(app.getHttpServer())
      .post('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Bad Custom', type: 'CUSTOM', openingBalance: '10.00' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Bad Predefined',
        type: 'BANK',
        customTypeName: 'Nope',
        openingBalance: '10.00',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Negative', type: 'CASH', openingBalance: '-5.00' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Float Balance',
        type: 'CASH',
        openingBalance: 100.5,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Spoofed',
        type: 'CASH',
        openingBalance: '10.00',
        currentBalance: '99999.00',
      })
      .expect(400);
  });

  it('lists predefined & Uncategorised categories separately and enforces hierarchy rules', async () => {
    const expenseRes = await request(app.getHttpServer())
      .get('/v1/categories?type=EXPENSE')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const expenseCategories = expenseRes.body as CategoryResponse[];

    const food = expenseCategories.find((c) => c.name === 'Food');
    const expUncat = expenseCategories.find((c) => c.isUncategorised);
    expect(food).toBeDefined();
    expect(food?.isSystem).toBe(true);
    expect(expUncat).toBeDefined();
    expect(expUncat?.name).toBe('Uncategorised');
    expect(expUncat?.isSystem).toBe(true);

    const groceries = food?.subcategories.find((s) => s.name === 'Groceries');
    expect(groceries).toBeDefined();

    foodCategoryId = food!.id;
    groceriesSubId = groceries!.id;
    expenseUncategorisedId = expUncat!.id;

    const incomeRes = await request(app.getHttpServer())
      .get('/v1/categories?type=INCOME')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const incomeCategories = incomeRes.body as CategoryResponse[];

    const salary = incomeCategories.find((c) => c.name === 'Salary');
    const incUncat = incomeCategories.find((c) => c.isUncategorised);
    expect(salary).toBeDefined();
    expect(incUncat).toBeDefined();
    expect(incUncat?.id).not.toBe(expenseUncategorisedId);

    salaryCategoryId = salary!.id;
    incomeUncategorisedId = incUncat!.id;

    // Create custom parent and level-2 subcategory
    const customParentRes = await request(app.getHttpServer())
      .post('/v1/categories')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Hobbies', type: 'EXPENSE', iconKey: 'entertainment' })
      .expect(201);
    const customParent = customParentRes.body as CategoryResponse;
    expect(customParent.isSystem).toBe(false);
    expect(customParent.isUncategorised).toBe(false);
    userACustomExpenseParentId = customParent.id;

    const customSubRes = await request(app.getHttpServer())
      .post('/v1/categories')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Photography',
        type: 'EXPENSE',
        parentId: userACustomExpenseParentId,
      })
      .expect(201);
    userACustomExpenseSubId = (customSubRes.body as CategoryResponse).id;

    const customIncRes = await request(app.getHttpServer())
      .post('/v1/categories')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'Tutoring', type: 'INCOME' })
      .expect(201);
    userACustomIncomeCatId = (customIncRes.body as CategoryResponse).id;

    // Reject duplicate name in same scope
    await request(app.getHttpServer())
      .post('/v1/categories')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ name: 'hobbies', type: 'EXPENSE' })
      .expect(409);

    // Reject depth > 2
    await request(app.getHttpServer())
      .post('/v1/categories')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Lenses',
        type: 'EXPENSE',
        parentId: userACustomExpenseSubId,
      })
      .expect(400);

    // Reject parent type mismatch
    await request(app.getHttpServer())
      .post('/v1/categories')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Bad Cross Type',
        type: 'INCOME',
        parentId: userACustomExpenseParentId,
      })
      .expect(400);

    // Reject subcategory under Uncategorised
    await request(app.getHttpServer())
      .post('/v1/categories')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        name: 'Sub Uncat',
        type: 'EXPENSE',
        parentId: expenseUncategorisedId,
      })
      .expect(400);

    // Cross-user isolation: User B cannot view User A's custom category or attach child to it
    await request(app.getHttpServer())
      .get(`/v1/categories/${userACustomExpenseParentId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .post('/v1/categories')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({
        name: 'Hijack Sub',
        type: 'EXPENSE',
        parentId: userACustomExpenseParentId,
      })
      .expect(404);
  });

  it('records income, expenses (with Uncategorised default & decimal precision), and atomic transfers', async () => {
    // Income with explicit category on bank (+5000.10)
    const inc1 = await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'INCOME',
        accountId: bankId,
        categoryId: salaryCategoryId,
        amount: '5000.10',
        occurredAt: '2026-12-15',
        description: 'Monthly salary',
        notes: 'December payroll',
      })
      .expect(201);
    incomeTxId = (inc1.body as TransactionResponse).id;
    expect((inc1.body as TransactionResponse).category?.name).toBe('Salary');

    // Income without category -> defaults to system INCOME Uncategorised on bank (+0.20)
    const inc2 = await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'INCOME',
        accountId: bankId,
        amount: '0.20',
        occurredAt: '2026-12-16',
        description: 'Cashback',
      })
      .expect(201);
    expect((inc2.body as TransactionResponse).category?.id).toBe(
      incomeUncategorisedId,
    );

    // Expense assigned to Food parent category on cash1 (-150.00)
    const exp1 = await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'EXPENSE',
        accountId: cash1Id,
        categoryId: foodCategoryId,
        amount: '150.00',
        occurredAt: '2026-12-17',
        description: 'Momo',
      })
      .expect(201);
    expenseTxId = (exp1.body as TransactionResponse).id;

    // Expense assigned to Groceries subcategory under Food on cash1 (-350.50)
    const exp2 = await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'EXPENSE',
        accountId: cash1Id,
        categoryId: groceriesSubId,
        amount: '350.50',
        occurredAt: '2026-12-18',
        description: 'Bhatbhateni',
      })
      .expect(201);
    expect((exp2.body as TransactionResponse).category?.parentName).toBe('Food');

    // Expense without category -> defaults to system EXPENSE Uncategorised on wallet (-50.25)
    const exp3 = await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'EXPENSE',
        accountId: walletId,
        amount: '50.25',
        occurredAt: '2026-12-19',
        description: 'Misc payment',
      })
      .expect(201);
    expect((exp3.body as TransactionResponse).category?.id).toBe(
      expenseUncategorisedId,
    );

    // Atomic transfer bank -> wallet (2000.00)
    const trf = await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'TRANSFER',
        accountId: bankId,
        destinationAccountId: walletId,
        amount: '2000.00',
        occurredAt: '2026-12-19T10:00:00.000Z',
        description: 'eSewa top-up',
      })
      .expect(201);
    const transferBody = trf.body as TransactionResponse;
    transferTxId = transferBody.id;
    expect(transferBody.category).toBeNull();
    expect(transferBody.account.id).toBe(bankId);
    expect(transferBody.destinationAccount?.id).toBe(walletId);

    // Verify transfer is stored as a single row in PostgreSQL
    const dbTransferCount = await prisma.transaction.count({
      where: { userId: userAId, type: 'TRANSFER' },
    });
    expect(dbTransferCount).toBe(1);

    // Verify exact server-calculated balances:
    // cash1: 1000.00 - 150.00 - 350.50 = 499.50
    // cash2: 500.50 (unchanged)
    // bank:  10000.00 + 5000.10 + 0.20 - 2000.00 = 13000.30 (exact 0.10 + 0.20 = 0.30!)
    // wallet: 250.25 - 50.25 + 2000.00 = 2200.00
    // custom: 0.00
    // total: 499.50 + 500.50 + 13000.30 + 2200.00 + 0.00 = 16200.30
    const accountsRes = await request(app.getHttpServer())
      .get('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const accountsBody = accountsRes.body as AccountsListResponse;
    const byId = new Map(accountsBody.accounts.map((a) => [a.id, a]));

    expect(byId.get(cash1Id)?.currentBalance).toBe('499.50');
    expect(byId.get(cash2Id)?.currentBalance).toBe('500.50');
    expect(byId.get(bankId)?.currentBalance).toBe('13000.30');
    expect(byId.get(walletId)?.currentBalance).toBe('2200.00');
    expect(byId.get(customAccountId)?.currentBalance).toBe('0.00');
    expect(accountsBody.totalBalance).toBe('16200.30');

    // Verify parent category summary aggregates subcategories and EXCLUDES transfers (FR-CAT-007)
    const expSummaryRes = await request(app.getHttpServer())
      .get('/v1/categories/summary?type=EXPENSE')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const expSummary = expSummaryRes.body as CategorySummaryResponse;
    expect(expSummary.totalAmount).toBe('550.75'); // 150 + 350.50 + 50.25 (NO 2000 transfer!)
    const foodSummary = expSummary.categories.find(
      (c) => c.categoryId === foodCategoryId,
    );
    expect(foodSummary?.directAmount).toBe('150.00');
    expect(foodSummary?.totalAmount).toBe('500.50');
    expect(foodSummary?.transactionCount).toBe(2);
    expect(foodSummary?.subcategories[0]?.categoryName).toBe('Groceries');
    expect(foodSummary?.subcategories[0]?.amount).toBe('350.50');

    const incSummaryRes = await request(app.getHttpServer())
      .get('/v1/categories/summary?type=INCOME')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const incSummary = incSummaryRes.body as CategorySummaryResponse;
    expect(incSummary.totalAmount).toBe('5000.30'); // 5000.10 + 0.20 (NO 2000 transfer!)
  });

  it('rejects invalid transactions, malformed inputs, and unauthorized cross-user access', async () => {
    // Same-account transfer
    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'TRANSFER',
        accountId: bankId,
        destinationAccountId: bankId,
        amount: '100.00',
        occurredAt: '2026-12-19',
      })
      .expect(400);

    // Transfer with category
    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'TRANSFER',
        accountId: bankId,
        destinationAccountId: walletId,
        categoryId: foodCategoryId,
        amount: '100.00',
        occurredAt: '2026-12-19',
      })
      .expect(400);

    // Transfer missing destinationAccountId
    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'TRANSFER',
        accountId: bankId,
        amount: '100.00',
        occurredAt: '2026-12-19',
      })
      .expect(400);

    // Expense with destinationAccountId
    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'EXPENSE',
        accountId: cash1Id,
        destinationAccountId: walletId,
        amount: '50.00',
        occurredAt: '2026-12-19',
      })
      .expect(400);

    // Mismatched category type (income category on expense)
    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'EXPENSE',
        accountId: cash1Id,
        categoryId: userACustomIncomeCatId,
        amount: '50.00',
        occurredAt: '2026-12-19',
      })
      .expect(400);

    // Invalid amount / date / type / non-whitelisted userId
    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'EXPENSE',
        accountId: cash1Id,
        amount: '0.00',
        occurredAt: '2026-12-19',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'EXPENSE',
        accountId: cash1Id,
        amount: '10.00',
        occurredAt: '2026-02-30',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'INVALID',
        accountId: cash1Id,
        amount: '10.00',
        occurredAt: '2026-12-19',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'EXPENSE',
        accountId: cash1Id,
        amount: '10.00',
        occurredAt: '2026-12-19',
        userId: userBId,
      })
      .expect(400);

    // Cross-user transfer rejected atomically without altering either account balance
    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        type: 'TRANSFER',
        accountId: bankId,
        destinationAccountId: userBAccountId,
        amount: '500.00',
        occurredAt: '2026-12-19',
      })
      .expect(404);

    // Cross-user account / category / transaction access rejected
    await request(app.getHttpServer())
      .get(`/v1/accounts/${bankId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({
        type: 'EXPENSE',
        accountId: bankId,
        amount: '10.00',
        occurredAt: '2026-12-19',
      })
      .expect(404);

    await request(app.getHttpServer())
      .post('/v1/transactions')
      .set('Authorization', `Bearer ${userBToken}`)
      .send({
        type: 'EXPENSE',
        accountId: userBAccountId,
        categoryId: userACustomExpenseParentId,
        amount: '10.00',
        occurredAt: '2026-12-19',
      })
      .expect(404);

    await request(app.getHttpServer())
      .get(`/v1/transactions/${incomeTxId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/v1/transactions/${expenseTxId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get('/v1/transactions/not-a-uuid')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(400);

    // Verify User A and User B balances are completely unchanged after rejected calls
    const userABank = await request(app.getHttpServer())
      .get(`/v1/accounts/${bankId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect((userABank.body as AccountResponse).currentBalance).toBe('13000.30');

    const userBBank = await request(app.getHttpServer())
      .get(`/v1/accounts/${userBAccountId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(200);
    expect((userBBank.body as AccountResponse).currentBalance).toBe('9000.00');
  });

  it('retrieves transaction history and individual transaction details', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const list = listRes.body as TransactionResponse[];
    expect(list).toHaveLength(6);
    expect(list[0]?.id).toBe(transferTxId);

    const detailRes = await request(app.getHttpServer())
      .get(`/v1/transactions/${transferTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const detail = detailRes.body as TransactionResponse;
    expect(detail.type).toBe('TRANSFER');
    expect(detail.account.name).toBe('Nabil Bank');
    expect(detail.destinationAccount?.name).toBe('eSewa');
    expect(detail.amount).toBe('2000.00');
    expect(detail.category).toBeNull();
    expect(detail.voidedAt).toBeNull();
  });

  it('edits active income, expense, and transfer transactions and recalculates balances', async () => {
    // Edit income: bank +5000.10 -> +5500.25 (+500.15 delta), clear notes
    const editedIncomeRes = await request(app.getHttpServer())
      .patch(`/v1/transactions/${incomeTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        amount: '5500.25',
        description: 'Revised salary',
        notes: null,
      })
      .expect(200);
    const editedIncome = editedIncomeRes.body as TransactionResponse;
    expect(editedIncome.amount).toBe('5500.25');
    expect(editedIncome.description).toBe('Revised salary');
    expect(editedIncome.notes).toBeNull();
    expect(editedIncome.voidedAt).toBeNull();

    // Edit expense: move cash1 -> cash2, 150.00 -> 200.00, change category to custom Photography sub
    const editedExpenseRes = await request(app.getHttpServer())
      .patch(`/v1/transactions/${expenseTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        accountId: cash2Id,
        categoryId: userACustomExpenseSubId,
        amount: '200.00',
        description: 'Camera accessories',
      })
      .expect(200);
    const editedExpense = editedExpenseRes.body as TransactionResponse;
    expect(editedExpense.account.id).toBe(cash2Id);
    expect(editedExpense.category?.id).toBe(userACustomExpenseSubId);
    expect(editedExpense.amount).toBe('200.00');

    // Edit transfer: bank -> wallet (2000.00) to bank -> custom (1500.00)
    const editedTransferRes = await request(app.getHttpServer())
      .patch(`/v1/transactions/${transferTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({
        destinationAccountId: customAccountId,
        amount: '1500.00',
        description: 'Moved to cooperative',
      })
      .expect(200);
    const editedTransfer = editedTransferRes.body as TransactionResponse;
    expect(editedTransfer.account.id).toBe(bankId);
    expect(editedTransfer.destinationAccount?.id).toBe(customAccountId);
    expect(editedTransfer.amount).toBe('1500.00');
    expect(editedTransfer.category).toBeNull();

    // Invalid & cross-user edit attempts
    await request(app.getHttpServer())
      .patch(`/v1/transactions/${transferTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ destinationAccountId: bankId })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/v1/transactions/${transferTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ categoryId: foodCategoryId })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/v1/transactions/${expenseTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ destinationAccountId: walletId })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/v1/transactions/${expenseTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ amount: '0.00' })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/v1/transactions/${incomeTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ accountId: userBAccountId })
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/v1/transactions/${incomeTxId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ amount: '1.00' })
      .expect(404);

    // Verify exact recalculated balances after edits:
    // cash1:  649.50
    // cash2:  300.50
    // bank:   14000.45
    // wallet: 200.00
    // custom: 1500.00
    // total:  16650.45
    const accountsRes = await request(app.getHttpServer())
      .get('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const byId = new Map(
      (accountsRes.body as AccountsListResponse).accounts.map((a) => [a.id, a]),
    );
    expect(byId.get(cash1Id)?.currentBalance).toBe('649.50');
    expect(byId.get(cash2Id)?.currentBalance).toBe('300.50');
    expect(byId.get(bankId)?.currentBalance).toBe('14000.45');
    expect(byId.get(walletId)?.currentBalance).toBe('200.00');
    expect(byId.get(customAccountId)?.currentBalance).toBe('1500.00');
    expect((accountsRes.body as AccountsListResponse).totalBalance).toBe(
      '16650.45',
    );

    const expSummaryRes = await request(app.getHttpServer())
      .get('/v1/categories/summary?type=EXPENSE')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect((expSummaryRes.body as CategorySummaryResponse).totalAmount).toBe(
      '600.75',
    );

    const incSummaryRes = await request(app.getHttpServer())
      .get('/v1/categories/summary?type=INCOME')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect((incSummaryRes.body as CategorySummaryResponse).totalAmount).toBe(
      '5500.45',
    );
  });

  it('voids income, expense, and transfer transactions idempotently, retains them in statements, excludes from balances/summaries, and blocks edits', async () => {
    // Unauthorized cross-user void rejected
    await request(app.getHttpServer())
      .post(`/v1/transactions/${incomeTxId}/void`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(404);

    // Void income (bank 14000.45 - 5500.25 = 8500.20)
    const voidIncomeRes = await request(app.getHttpServer())
      .post(`/v1/transactions/${incomeTxId}/void`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const voidedIncome = voidIncomeRes.body as TransactionResponse;
    expect(voidedIncome.voidedAt).not.toBeNull();
    expect(voidedIncome.amount).toBe('5500.25');
    expect(voidedIncome.description).toBe('Revised salary');

    // Repeated void is idempotent and preserves original voidedAt
    const repeatVoidIncomeRes = await request(app.getHttpServer())
      .post(`/v1/transactions/${incomeTxId}/void`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect((repeatVoidIncomeRes.body as TransactionResponse).voidedAt).toBe(
      voidedIncome.voidedAt,
    );

    // Void expense (cash2 300.50 + 200.00 = 500.50)
    const voidExpenseRes = await request(app.getHttpServer())
      .post(`/v1/transactions/${expenseTxId}/void`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const voidedExpense = voidExpenseRes.body as TransactionResponse;
    expect(voidedExpense.voidedAt).not.toBeNull();
    expect(voidedExpense.amount).toBe('200.00');
    expect(voidedExpense.category?.id).toBe(userACustomExpenseSubId);

    // Void transfer (bank 8500.20 + 1500.00 = 10000.20; custom 1500.00 - 1500.00 = 0.00)
    const voidTransferRes = await request(app.getHttpServer())
      .post(`/v1/transactions/${transferTxId}/void`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const voidedTransfer = voidTransferRes.body as TransactionResponse;
    expect(voidedTransfer.voidedAt).not.toBeNull();
    expect(voidedTransfer.amount).toBe('1500.00');

    // Repeated transfer void causes no extra financial effect
    const repeatVoidTransferRes = await request(app.getHttpServer())
      .post(`/v1/transactions/${transferTxId}/void`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect((repeatVoidTransferRes.body as TransactionResponse).voidedAt).toBe(
      voidedTransfer.voidedAt,
    );

    // Verify voided transactions cannot be modified (409 Conflict)
    await request(app.getHttpServer())
      .patch(`/v1/transactions/${incomeTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ amount: '10.00' })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/v1/transactions/${expenseTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ description: 'Should fail' })
      .expect(409);

    await request(app.getHttpServer())
      .patch(`/v1/transactions/${transferTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ amount: '10.00' })
      .expect(409);

    // Verify all 6 transactions remain visible in statements with voidedAt populated
    const historyRes = await request(app.getHttpServer())
      .get('/v1/transactions')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const history = historyRes.body as TransactionResponse[];
    expect(history).toHaveLength(6);
    const voidedIds = history
      .filter((tx) => tx.voidedAt !== null)
      .map((tx) => tx.id)
      .sort();
    expect(voidedIds).toEqual([incomeTxId, expenseTxId, transferTxId].sort());

    const voidedDetailRes = await request(app.getHttpServer())
      .get(`/v1/transactions/${transferTxId}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect((voidedDetailRes.body as TransactionResponse).voidedAt).toBe(
      voidedTransfer.voidedAt,
    );

    // Verify exact balances exclude voided transactions:
    // cash1:  649.50
    // cash2:  500.50
    // bank:   10000.20
    // wallet: 200.00
    // custom: 0.00
    // total:  11350.20 (11750.75 opening + 0.20 - 350.50 - 50.25)
    const accountsRes = await request(app.getHttpServer())
      .get('/v1/accounts')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const byId = new Map(
      (accountsRes.body as AccountsListResponse).accounts.map((a) => [a.id, a]),
    );
    expect(byId.get(cash1Id)?.currentBalance).toBe('649.50');
    expect(byId.get(cash2Id)?.currentBalance).toBe('500.50');
    expect(byId.get(bankId)?.currentBalance).toBe('10000.20');
    expect(byId.get(walletId)?.currentBalance).toBe('200.00');
    expect(byId.get(customAccountId)?.currentBalance).toBe('0.00');
    expect((accountsRes.body as AccountsListResponse).totalBalance).toBe(
      '11350.20',
    );

    // Verify category summaries exclude voided transactions
    const expSummaryRes = await request(app.getHttpServer())
      .get('/v1/categories/summary?type=EXPENSE')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    const expSummary = expSummaryRes.body as CategorySummaryResponse;
    expect(expSummary.totalAmount).toBe('400.75'); // 350.50 + 50.25
    const hobbiesSummary = expSummary.categories.find(
      (c) => c.categoryId === userACustomExpenseParentId,
    );
    expect(hobbiesSummary?.totalAmount).toBe('0.00');
    expect(hobbiesSummary?.transactionCount).toBe(0);

    const incSummaryRes = await request(app.getHttpServer())
      .get('/v1/categories/summary?type=INCOME')
      .set('Authorization', `Bearer ${userAToken}`)
      .expect(200);
    expect((incSummaryRes.body as CategorySummaryResponse).totalAmount).toBe(
      '0.20',
    );

    // User B balance completely untouched
    const userBBank = await request(app.getHttpServer())
      .get(`/v1/accounts/${userBAccountId}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .expect(200);
    expect((userBBank.body as AccountResponse).currentBalance).toBe('9000.00');
  });
});
