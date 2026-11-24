/**
 * WS7：custom-page list/detail 的 fullHtmlUrl 与 PC 同源（观看域）。
 * 不新增 shareUrl；自定义域名换 host 是 PC 前端 resolveCustomPageShareUrl 的事。
 */
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CustomPage, CustomPageStatus } from './entity/custom-page.entity';
import { CustomPageService } from './custom-page.service';
import { CosService } from '../cos/cos.service';
import { MaterialCdnService } from '../cdn/material-cdn.service';
import { WatchCdnPurgeService } from '../cdn/watch-cdn-purge.service';
import { User } from '../user/entity/user.entity';
import { ForbiddenException } from '@nestjs/common';
import { Like } from 'typeorm';
import request from 'supertest';
import { CustomPageController } from './custom-page.controller';
import { ManageAuthGuard } from '../auth/guards/manage.guard';
import config from '../config';

jest.mock('../config', () => ({
  ...jest.requireActual('../config'),
  __esModule: true,
  default: {
    ...jest.requireActual('../config').default,
    deployMode: 'cloud',
    watchDomain: 'https://watch.example.test',
    playerWatchDomain: 'media.example.test',
    materialCdnDomain: 'material.example.test',
  },
}));

jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: { completions: { create: jest.fn() } },
  }));
});
jest.mock('../cos/cos.service', () => {
  return {
    CosService: jest.fn().mockImplementation(() => ({
      deleteMaterialPreviewObject: jest.fn(),
    })),
  };
});

const USER_ID = 'user-1';
const PAGE_ID = 'page-uuid-1';
const OSS_FULL_HTML_URL =
  'https://test-material.cuplayer.net/user-1/uploadmaterial/custom-page/page-uuid-1/index.html';

describe('CustomPageService fullHtmlUrl（与 PC 同源，无 shareUrl）', () => {
  let service: CustomPageService;
  let repository: jest.Mocked<Repository<CustomPage>>;
  let module: TestingModule;
  let sessionUser: Record<string, unknown>;

  const watchHost = new URL(
    config.watchDomain.startsWith('http')
      ? config.watchDomain
      : `https://${config.watchDomain}`,
  ).hostname;
  const playerWatchHost = String(config.playerWatchDomain || '')
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');

  const createPage = (overrides: Partial<CustomPage> = {}): CustomPage => {
    const now = new Date();
    return {
      id: PAGE_ID,
      userid: USER_ID,
      pageName: '未命名页面',
      description: 'desc',
      status: CustomPageStatus.PUBLISHED,
      htmlUrl: 'html',
      cssUrl: 'css',
      jsUrl: 'js',
      fullHtmlUrl: OSS_FULL_HTML_URL,
      fullHtmlHash: 'abc',
      ptime: now,
      lmodify: now,
      ...overrides,
    } as CustomPage;
  };

  beforeEach(async () => {
    sessionUser = { userid: USER_ID, ccUserId: USER_ID, jwtType: 'manage', isAdministrator: true };
    module = await Test.createTestingModule({
      controllers: [CustomPageController],
      providers: [
        CustomPageService,
        {
          provide: getRepositoryToken(CustomPage, 'polyv'),
          useValue: {
            findAndCount: jest.fn().mockResolvedValue([[], 0]),
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: CosService,
          useValue: { deleteMaterialPreviewObject: jest.fn() },
        },
        {
          provide: MaterialCdnService,
          useValue: { enqueue: jest.fn().mockResolvedValue(undefined) },
        },
        {
          provide: WatchCdnPurgeService,
          useValue: { purgeCustomPages: jest.fn().mockResolvedValue(undefined) },
        },
        { provide: getRepositoryToken(User, 'default'), useValue: { find: jest.fn().mockResolvedValue([]) } },
      ],
    }).overrideGuard(ManageAuthGuard).useValue(new ManageAuthGuard({
      get: jest.fn().mockImplementation(async () => JSON.stringify(sessionUser)),
      expire: jest.fn().mockResolvedValue(1),
    } as never)).compile();

    service = module.get(CustomPageService);
    repository = module.get(
      getRepositoryToken(CustomPage, 'polyv'),
    ) as jest.Mocked<Repository<CustomPage>>;
    jest.clearAllMocks();
  });

  afterEach(async () => { await module?.close(); });

  it('getList：fullHtmlUrl 是观看域、路径 /custom-page/，不是视频域；无 shareUrl', async () => {
    repository.findAndCount.mockResolvedValue([[createPage()], 1]);

    const result = await service.getList(USER_ID, { page: 1, pageSize: 10 });
    const item = result.list[0] as any;
    const full = new URL(item.fullHtmlUrl);

    expect(full.hostname).toBe(watchHost);
    expect(full.pathname).toMatch(/^\/custom-page\//);
    expect(full.hostname).not.toBe(playerWatchHost);
    expect(item.fullHtmlUrl).not.toContain(playerWatchHost);
    expect(item.shareUrl).toBeUndefined();
  });

  it('getById：同上', async () => {
    repository.findOne.mockResolvedValue(createPage());

    const result = await service.getById(USER_ID, PAGE_ID);
    const item = result.data as any;
    expect(new URL(item.fullHtmlUrl).hostname).toBe(watchHost);
    expect(item.shareUrl).toBeUndefined();
  });

  it('ordinary list ignores a different query userid and keeps authenticated account, search and pagination', async () => {
    repository.findAndCount.mockResolvedValue([[], 0]);
    await service.getList(USER_ID, { page: 2, pageSize: 5, keyword: ' boletín ', userid: 'other-account' });
    expect(repository.findAndCount).toHaveBeenCalledWith({
      where: { userid: USER_ID, pageName: Like('%boletín%') },
      order: { ptime: 'DESC' }, skip: 5, take: 5,
    });
  });

  it('authenticated HTTP list cannot select another account through query userid', async () => {
    const pages = [createPage({ id: 'mine' }), createPage({ id: 'other', userid: 'other-account' })];
    repository.findAndCount.mockImplementation(async ({ where }: any) => {
      const rows = pages.filter((page) => page.userid === where.userid);
      return [rows, rows.length];
    });
    const app = module.createNestApplication();
    try {
      await app.init();
      const response = await request(app.getHttpServer()).get('/custom-page/list')
        .query({ userid: 'other-account' }).set('x-auth-token', 'unit-token').expect(200);
      expect(response.body.data.list.map((item: CustomPage) => item.id)).toEqual(['mine']);
    } finally {
      await app.close();
    }
  });

  it.each([undefined, '', '   '])('ordinary list rejects missing owner %j before querying', async (owner) => {
    await expect(service.getList(owner as string, { page: 1, pageSize: 5, userid: 'other-account' }))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(repository.findAndCount).not.toHaveBeenCalled();
  });

  it('super-manager list still supports explicit account drilldown', async () => {
    repository.findAndCount.mockResolvedValue([[], 0]);
    await service.getGlobalList({ page: 2, pageSize: 5, keyword: ' boletín ', userid: ' other-account ' });
    expect(repository.findAndCount).toHaveBeenCalledWith({
      where: { userid: 'other-account', pageName: Like('%boletín%') },
      order: { lmodify: 'DESC' }, skip: 5, take: 5,
    });
  });

  const ownedOperations = [
    ['detail', (owner: string) => service.getById(owner, PAGE_ID)],
    ['create', (owner: string) => service.create(owner, { pageName: 'Nueva página' })],
    ['update', (owner: string) => service.update(owner, PAGE_ID, { pageName: 'Nueva página' })],
    ['delete', (owner: string) => service.delete(owner, PAGE_ID)],
    ['publish', (owner: string) => service.publish(owner, PAGE_ID, { fullHtmlUrl: OSS_FULL_HTML_URL, fullHtmlHash: 'new-hash' })],
    ['unpublish', (owner: string) => service.unpublish(owner, PAGE_ID)],
  ] as const;

  describe.each(ownedOperations)('%s account boundary', (_name, run) => {
    it.each([undefined, '', '   '])('rejects missing owner %j without querying or writing', async (owner) => {
      await expect(run(owner as string)).rejects.toBeInstanceOf(ForbiddenException);
      expect(repository.findOne).not.toHaveBeenCalled();
      expect(repository.create).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
      expect(repository.delete).not.toHaveBeenCalled();
      expect(module.get(CosService).deleteMaterialPreviewObject).not.toHaveBeenCalled();
    });
  });

  const existingPageOperations = ownedOperations.filter(([name]) => name !== 'create');
  it.each(existingPageOperations)('%s rejects a page that does not belong to the current account', async (_name, run) => {
    repository.findOne.mockResolvedValue(null);
    expect((await run(USER_ID)).success).toBe(false);
    expect(repository.findOne).toHaveBeenCalledWith({ where: { id: PAGE_ID, userid: USER_ID } });
    expect(repository.save).not.toHaveBeenCalled();
    expect(repository.delete).not.toHaveBeenCalled();
    expect(module.get(CosService).deleteMaterialPreviewObject).not.toHaveBeenCalled();
  });

  it.each(existingPageOperations)('%s keeps valid account-scoped behavior', async (name, run) => {
    repository.findOne.mockResolvedValue(createPage());
    repository.save.mockImplementation(async (entity: CustomPage) => entity);
    repository.delete.mockResolvedValue({ affected: 1, raw: {} });
    expect((await run(USER_ID)).success).toBe(true);
    expect(repository.findOne).toHaveBeenCalledWith({ where: { id: PAGE_ID, userid: USER_ID } });
    if (name === 'delete') expect(repository.delete).toHaveBeenCalledWith({ id: PAGE_ID, userid: USER_ID });
    if (name === 'unpublish') {
      expect(repository.save).toHaveBeenCalledWith(expect.objectContaining({ status: CustomPageStatus.DRAFT, fullHtmlUrl: undefined, fullHtmlHash: undefined }));
      expect(module.get(CosService).deleteMaterialPreviewObject).toHaveBeenCalledWith(OSS_FULL_HTML_URL);
    }
  });

  it('create uses the authenticated owner and starts in draft', async () => {
    repository.create.mockImplementation((entity: CustomPage) => entity);
    repository.save.mockImplementation(async (entity: CustomPage) => ({ ...entity, id: PAGE_ID }));
    const result = await service.create(USER_ID, { pageName: 'Nueva página', userid: 'other-account' } as any);
    expect(result.success).toBe(true);
    expect(repository.create).toHaveBeenCalledWith(expect.objectContaining({ userid: USER_ID, status: CustomPageStatus.DRAFT, pageName: 'Nueva página' }));
  });

  it.each([undefined, '0', '2', '3', '4'])('unpublish refuses a child without custom-page write permission: %j', async (level) => {
    Object.assign(sessionUser, { childuserid: 'child-1', userlevel: level, isAdministrator: false });
    const app = module.createNestApplication();
    try {
      await app.init();
      const response = await request(app.getHttpServer()).post(`/custom-page/${PAGE_ID}/unpublish`)
        .set('x-auth-token', 'unit-token').expect(201);
      expect(response.body.success).toBe(false);
      expect(repository.findOne).not.toHaveBeenCalled();
      expect(repository.save).not.toHaveBeenCalled();
    } finally { await app.close(); }
  });

  it.each([false, true])('unpublish uses the owning account for an authorized main/operator session: child=%s', async (child) => {
    Object.assign(sessionUser, { userid: 'login-id', ccUserId: USER_ID });
    if (child) Object.assign(sessionUser, { childuserid: 'child-1', userlevel: '1', isAdministrator: false });
    repository.findOne.mockResolvedValue(createPage());
    repository.save.mockImplementation(async (entity: CustomPage) => entity);
    const app = module.createNestApplication();
    try {
      await app.init();
      const response = await request(app.getHttpServer()).post(`/custom-page/${PAGE_ID}/unpublish`)
        .set('x-auth-token', 'unit-token').expect(201);
      expect(response.body.success).toBe(true);
      expect(repository.findOne).toHaveBeenCalledWith({ where: { id: PAGE_ID, userid: USER_ID } });
    } finally { await app.close(); }
  });

  it('草稿无 fullHtmlUrl', async () => {
    repository.findAndCount.mockResolvedValue([
      [
        createPage({
          status: CustomPageStatus.DRAFT,
          fullHtmlUrl: undefined,
        }),
      ],
      1,
    ]);

    const result = await service.getList(USER_ID, { page: 1, pageSize: 10 });
    const item = result.list[0] as any;
    expect(item.fullHtmlUrl).toBeUndefined();
    expect(item.shareUrl).toBeUndefined();
  });

  it('私有化：对象存储地址转换为观看页 custom-page 公开地址', () => {
    const previousDeployMode = config.deployMode;
    const previousWatchDomain = config.watchDomain;
    config.deployMode = 'private';
    config.watchDomain = 'http://127.0.0.1:30112';

    try {
      const result = (service as any).getCustomPageUrl(
        'http://127.0.0.1:30900/vod-material/user-1/uploadmaterial/custom-page/page-uuid-1/index.html',
      );
      expect(result).toBe(
        'http://127.0.0.1:30112/custom-page/user-1/uploadmaterial/custom-page/page-uuid-1/index.html',
      );
    } finally {
      config.deployMode = previousDeployMode;
      config.watchDomain = previousWatchDomain;
    }
  });
});
