import { getRedisConnectionToken } from '@nestjs-modules/ioredis';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { FindManyOptions, FindOperator } from 'typeorm';
import { SUPER_ADMIN_TOKEN_PREFIX } from '../../common/redisStaticVal';
import { UserStatus } from '../../common/enums/user-status.enum';
import { ContentController } from '../../content/content.controller';
import { UserContent } from '../../content/content.entity';
import { ContentService } from '../../content/content.service';
import { OverviewVideoShareService } from '../../media/overview-video-share.service';
import { RustfsProvider } from '../../storage/rustfs.provider';
import { StorageProviderFactory } from '../../storage/storage-provider.factory';
import { TrialService } from '../../trial/trial.service';
import { User } from '../../user/entity/user.entity';
import { SuperContentReviewController } from './super-content-review.controller';
import { SuperContentReviewService } from './super-content-review.service';

describe('content visibility across user and platform workspaces', () => {
  const endpoint = '/super-manager/content-review/list';
  const rows = new Map<string, UserContent>();
  const adminToken = 'platform-test';
  const registeredToken = 'registered-test';
  const guestToken = 'guest-test';
  const accounts = [
    {
      userId: 'registered',
      name: 'Registered user',
      status: UserStatus.NORMAL,
    },
    { userId: 'guest', name: 'Guest workspace', status: UserStatus.TRIAL },
  ];
  const tokens = new Map<string, object>([
    [registeredToken, { jwtType: 'manage', userid: 'registered' }],
    [guestToken, { jwtType: 'manage', userid: 'guest', isTrial: true }],
    [
      SUPER_ADMIN_TOKEN_PREFIX + adminToken,
      { jwtType: 'superAdmin', isSuperAdmin: true },
    ],
  ]);
  const records = {
    save: async (row: UserContent) => {
      rows.set(row.id, { ...row });
      return row;
    },
    findOneBy: async (criteria: Partial<UserContent>) =>
      [...rows.values()].find((row) =>
        Object.entries(criteria).every(([key, value]) => row[key] === value),
      ),
    findAndCount: async ({
      where,
      skip = 0,
      take = 20,
    }: FindManyOptions<UserContent>) => {
      const filters = Array.isArray(where) ? where : [where || {}];
      const results = [...rows.values()].filter((row) =>
        filters.some((filter) =>
          Object.entries(filter).every(([key, value]) =>
            value instanceof FindOperator
              ? String(row[key]).includes(
                  value.value.slice(1, -1).replace(/\\([\\%_])/g, '$1'),
                )
              : row[key] === value,
          ),
        ),
      );
      return [results.slice(skip, skip + take), results.length];
    },
  };
  let app: INestApplication;

  beforeAll(async () => {
    const storage = Object.assign(Object.create(RustfsProvider.prototype), {
      headObjectSize: async () => 20,
    });
    const module = await Test.createTestingModule({
      controllers: [ContentController, SuperContentReviewController],
      providers: [
        ContentService,
        SuperContentReviewService,
        { provide: getRepositoryToken(UserContent), useValue: records },
        {
          provide: getRepositoryToken(User),
          useValue: {
            find: async ({ where }) =>
              accounts.filter(({ userId }) =>
                where.userId.value.includes(userId),
              ),
          },
        },
        {
          provide: getRedisConnectionToken(),
          useValue: {
            get: async (key: string) => JSON.stringify(tokens.get(key) || null),
            expire: jest.fn(),
            del: jest.fn(),
            zrem: jest.fn(),
          },
        },
        {
          provide: OverviewVideoShareService,
          useValue: {
            prepare: async () => ({
              id: 'v-fixture',
              upload: { url: 'https://storage.example', fields: {} },
            }),
          },
        },
        {
          provide: StorageProviderFactory,
          useValue: { getProvider: () => storage },
        },
        {
          provide: TrialService,
          useValue: {
            isTrial: async (userid: string) => userid === 'guest',
            reserveUploads: jest.fn(),
            registerQr: jest.fn(),
          },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => app?.close());
  beforeEach(() => rows.clear());

  const prepare = async (token: string, name: string, mime: string) => {
    const response = await request(app.getHttpServer())
      .post('/content/upload')
      .set('x-auth-token', token)
      .send({ name, mime, size: 20 })
      .expect(201);
    return response.body.data.id as string;
  };

  it('shows the same completed media and links on both sides, with user lists scoped to their own tokens', async () => {
    const imageId = await prepare(registeredToken, 'catalog.png', 'image/png');
    const fileId = await prepare(guestToken, 'guest.pdf', 'application/pdf');
    await prepare(guestToken, 'interrupted.mp3', 'audio/mpeg');

    for (const [id, token] of [
      [imageId, registeredToken],
      [fileId, guestToken],
    ]) {
      await request(app.getHttpServer())
        .post(`/content/${id}/complete`)
        .set('x-auth-token', token)
        .expect(201);
    }
    const link = await request(app.getHttpServer())
      .post('/content/link')
      .set('x-auth-token', guestToken)
      .send({ url: 'https://example.com/catalog' })
      .expect(201);

    const registered = await request(app.getHttpServer())
      .get('/content?userid=guest')
      .set('x-auth-token', registeredToken)
      .expect(200);
    expect(registered.body.data.list.map((item) => item.id)).toEqual([imageId]);
    const guest = await request(app.getHttpServer())
      .get('/content')
      .set('x-auth-token', guestToken)
      .expect(200);
    expect(guest.body.data.list.map((item) => item.id)).toEqual([
      fileId,
      link.body.data.id,
    ]);

    const platform = await request(app.getHttpServer())
      .get(endpoint)
      .set('x-auth-token', adminToken)
      .expect('Cache-Control', 'no-store')
      .expect(200);
    expect(platform.body.data).toMatchObject({
      page: 1,
      pageSize: 20,
      total: 3,
    });
    expect(platform.body.data.list).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: imageId,
          accountType: 'registered',
          type: 'image',
        }),
        expect.objectContaining({
          id: fileId,
          accountType: 'trial',
          type: 'file',
        }),
        expect.objectContaining({
          id: link.body.data.id,
          accountType: 'trial',
          type: 'link',
          url: 'https://example.com/catalog',
        }),
      ]),
    );
    expect(
      platform.body.data.list.every((item) => !('storageId' in item)),
    ).toBe(true);

    await request(app.getHttpServer())
      .post(`/content/${fileId}/delete`)
      .set('x-auth-token', guestToken)
      .expect(201);
    const filtered = await request(app.getHttpServer())
      .get(endpoint)
      .query({ type: 'link', keyword: 'guest', page: 1, pageSize: 1 })
      .set('x-auth-token', adminToken)
      .expect(200);
    expect(filtered.body.data).toMatchObject({
      pageSize: 1,
      total: 1,
      list: [{ id: link.body.data.id }],
    });
    const deleted = await request(app.getHttpServer())
      .get(endpoint)
      .query({ keyword: fileId })
      .set('x-auth-token', adminToken)
      .expect(200);
    expect(deleted.body.data.total).toBe(0);
  });

  it.each(['', registeredToken, guestToken])(
    'rejects non-platform sessions (%s)',
    async (token) => {
      await request(app.getHttpServer())
        .get(endpoint)
        .set('x-auth-token', token)
        .expect(401);
    },
  );

  it.each(['type=unknown', 'page=0', 'pageSize=101'])(
    'rejects invalid list filters (%s)',
    async (query) => {
      await request(app.getHttpServer())
        .get(`${endpoint}?${query}`)
        .set('x-auth-token', adminToken)
        .expect(400);
    },
  );
});
