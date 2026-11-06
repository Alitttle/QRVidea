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
import { CensorService } from '../censor/censor.service';
import config from '../config';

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
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CustomPageService,
        {
          provide: getRepositoryToken(CustomPage, 'polyv'),
          useValue: {
            findAndCount: jest.fn(),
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
        {
          provide: CensorService,
          useValue: {
            checkDefaultBadword: jest.fn().mockResolvedValue({ ok: true }),
          },
        },
      ],
    }).compile();

    service = module.get(CustomPageService);
    repository = module.get(
      getRepositoryToken(CustomPage, 'polyv'),
    ) as jest.Mocked<Repository<CustomPage>>;
    jest.clearAllMocks();
  });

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
