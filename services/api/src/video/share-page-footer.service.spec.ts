jest.mock('../common/initRedis', () => {
  const mockRedis = {
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    del: jest.fn().mockResolvedValue(1),
    disconnect: jest.fn(),
    status: 'ready' as const,
  };

  return {
    __esModule: true,
    default: jest.fn().mockResolvedValue(mockRedis),
  };
});

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UserConfigItemEntity } from '../user/entity/user-config-item.entity';
import { UserGlobalService } from '../user/user.global.service';
import {
  DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
  DEFAULT_SHARE_PAGE_FOOTER_URL,
  SharePageFooterService,
} from './share-page-footer.service';
import { SHARE_PAGE_FOOTER_FOR_WATCH_CACHE } from '../common/redisStaticVal';
import { deleteRedisCache } from '../common/decorators/redisCache';

jest.mock('../common/decorators/redisCache', () => {
  const actual = jest.requireActual('../common/decorators/redisCache');
  return {
    ...actual,
    deleteRedisCache: jest.fn().mockResolvedValue(1),
  };
});

describe('SharePageFooterService', () => {
  let service: SharePageFooterService;
  let userGlobalService: { isCuplayeFreePackageUser: jest.Mock };
  let userConfigItemRepository: { find: jest.Mock };

  beforeEach(async () => {
    jest.clearAllMocks();
    userGlobalService = {
      isCuplayeFreePackageUser: jest.fn(),
    };
    userConfigItemRepository = {
      find: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SharePageFooterService,
        {
          provide: UserGlobalService,
          useValue: userGlobalService,
        },
        {
          provide: getRepositoryToken(UserConfigItemEntity, 'polyv'),
          useValue: userConfigItemRepository,
        },
      ],
    }).compile();

    service = module.get(SharePageFooterService);
  });

  it('Mexico default footer is QRVidea, not Cuplayer', () => {
    expect(DEFAULT_SHARE_PAGE_FOOTER_CONTENT).toBe('Tecnología de QRVidea');
    expect(DEFAULT_SHARE_PAGE_FOOTER_URL).toBe('https://www.qrveo.com');
    expect(DEFAULT_SHARE_PAGE_FOOTER_CONTENT).not.toMatch(/酷播/);
    expect(DEFAULT_SHARE_PAGE_FOOTER_URL).not.toMatch(/cuplayer\.com/);
  });

  it('returns default footer for empty userId', async () => {
    const result = await service.resolveForWatch('');
    expect(result).toEqual({
      visible: true,
      content: DEFAULT_SHARE_PAGE_FOOTER_CONTENT,
      url: DEFAULT_SHARE_PAGE_FOOTER_URL,
    });
  });

  it('returns QRVidea default footer for free package users', async () => {
    userGlobalService.isCuplayeFreePackageUser.mockResolvedValue(true);

    const result = await service.resolveForWatch('user-1');

    expect(result.visible).toBe(true);
    expect(result.content).toBe('Tecnología de QRVidea');
    expect(result.url).toBe('https://www.qrveo.com');
    expect(userConfigItemRepository.find).not.toHaveBeenCalled();
  });

  it('hides footer when paid user disabled customization', async () => {
    userGlobalService.isCuplayeFreePackageUser.mockResolvedValue(false);
    userConfigItemRepository.find.mockResolvedValue([
      { configKey: 'sharePageFooterEnabled', configValue: 'N' },
    ]);

    const result = await service.resolveForWatch('user-1');

    expect(result).toEqual({ visible: false, content: '', url: '' });
  });

  it('returns custom footer when paid user enabled customization', async () => {
    userGlobalService.isCuplayeFreePackageUser.mockResolvedValue(false);
    userConfigItemRepository.find.mockResolvedValue([
      { configKey: 'sharePageFooterEnabled', configValue: 'Y' },
      { configKey: 'sharePageFooterContent', configValue: '我的公司' },
      { configKey: 'sharePageFooterUrl', configValue: 'https://example.com' },
    ]);

    const result = await service.resolveForWatch('user-1');

    expect(result).toEqual({
      visible: true,
      content: '我的公司',
      url: 'https://example.com',
    });
  });

  it('invalidateResolveForWatchCache deletes redis cache by userId', async () => {
    await service.invalidateResolveForWatchCache(' user-1 ');

    expect(deleteRedisCache).toHaveBeenCalledWith(
      'resolveForWatch',
      ['user-1'],
      { prefix: SHARE_PAGE_FOOTER_FOR_WATCH_CACHE },
    );
  });

  it('invalidateResolveForWatchCache skips empty userId', async () => {
    await service.invalidateResolveForWatchCache('  ');

    expect(deleteRedisCache).not.toHaveBeenCalled();
  });
});
