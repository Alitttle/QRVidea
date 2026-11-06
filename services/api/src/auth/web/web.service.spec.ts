import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { WebService } from './web.service';
import { ViewerService } from '../../viewer/viewer.service';
import { Redis } from 'ioredis';
import { VideoColumn } from '../../video-column/entities/video-column.entity';
import { ViewerLoginSource } from '../../viewer/viewer-login-source';

describe('WebService', () => {
  let service: WebService;
  let redisMock: jest.Mocked<Pick<Redis, 'exists' | 'get'>>;
  let videoColumnRepo: { findOne: jest.Mock };
  let viewerService: {
    findViewerById: jest.Mock;
    getToken: jest.Mock;
  };

  beforeEach(async () => {
    const mockViewerService = {
      findViewerById: jest.fn(),
      getToken: jest.fn(),
    };
    viewerService = mockViewerService;

    redisMock = {
      exists: jest.fn(),
      get: jest.fn(),
    } as any;

    videoColumnRepo = {
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WebService,
        {
          provide: ViewerService,
          useValue: mockViewerService,
        },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: redisMock,
        },
        {
          provide: getRepositoryToken(VideoColumn),
          useValue: videoColumnRepo,
        },
      ],
    }).compile();

    service = module.get<WebService>(WebService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('checkColumnViewerToken', () => {
    const rid = 'abcd1234';
    const token = 't1';

    it('throws when column missing', async () => {
      videoColumnRepo.findOne.mockResolvedValue(null);
      await expect(
        service.checkColumnViewerToken(rid, token),
      ).rejects.toThrow('专栏不存在');
    });

    it('KV 无 token、无 guestViewerId → expired', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        rid,
        publishChannel: 'weixinH5',
      });
      redisMock.get.mockResolvedValue(null);
      const r = await service.checkColumnViewerToken(rid, token);
      expect(r).toEqual({ expired: true });
    });

    it('KV 无 token、专栏 web、无 guestViewerId → expired', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        rid,
        publishChannel: 'web',
      });
      redisMock.get.mockResolvedValue(null);
      const r = await service.checkColumnViewerToken(rid, token);
      expect(r).toEqual({ expired: true });
    });

    it('KV 无 token、专栏 web、游客 id 无效 → expired', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        rid,
        publishChannel: 'web',
      });
      redisMock.get.mockResolvedValue(null);
      viewerService.findViewerById.mockResolvedValue(null);
      const r = await service.checkColumnViewerToken(
        rid,
        token,
        '22222222-2222-4222-8222-222222222222',
      );
      expect(r).toEqual({ expired: true });
    });

    it('KV 无 token、专栏 web、游客有效 → newToken', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        rid,
        publishChannel: 'web',
      });
      redisMock.get.mockResolvedValue(null);
      const guestId = '22222222-2222-4222-8222-222222222222';
      viewerService.findViewerById.mockResolvedValue({
        id: guestId,
        loginSource: ViewerLoginSource.WEB_GUEST,
      });
      viewerService.getToken.mockResolvedValue('fresh-jwt');
      const r = await service.checkColumnViewerToken(rid, token, guestId);
      expect(r).toEqual({ expired: false, newToken: 'fresh-jwt' });
      expect(viewerService.getToken).toHaveBeenCalledWith(
        expect.objectContaining({
          isGuestToken: true,
        }),
      );
    });

    it('KV 有 token、非游客标记 → 未过期', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        rid,
        publishChannel: 'weixinH5',
      });
      const viewerId = '11111111-1111-4111-8111-111111111111';
      redisMock.get.mockResolvedValue(
        JSON.stringify({ jwtType: 'viewer', id: viewerId }),
      );
      viewerService.findViewerById.mockResolvedValue({
        id: viewerId,
        loginSource: ViewerLoginSource.WEIXIN,
      });
      const r = await service.checkColumnViewerToken(rid, token);
      expect(r).toEqual({ expired: false });
    });

    it('KV 有 token、isGuestToken、web 专栏 → 未过期', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        rid,
        publishChannel: 'web',
      });
      const viewerId = '22222222-2222-4222-8222-222222222222';
      redisMock.get.mockResolvedValue(
        JSON.stringify({
          jwtType: 'viewer',
          id: viewerId,
          isGuestToken: true,
        }),
      );
      viewerService.findViewerById.mockResolvedValue({
        id: viewerId,
        loginSource: ViewerLoginSource.WEB_GUEST,
      });
      const r = await service.checkColumnViewerToken(rid, token);
      expect(r).toEqual({ expired: false });
    });

    it('KV 有 isGuestToken、历史 weixinH5 专栏 → 未过期', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        rid,
        publishChannel: 'weixinH5',
      });
      const viewerId = '22222222-2222-4222-8222-222222222222';
      redisMock.get.mockResolvedValue(
        JSON.stringify({
          jwtType: 'viewer',
          id: viewerId,
          isGuestToken: true,
        }),
      );
      viewerService.findViewerById.mockResolvedValue({
        id: viewerId,
        loginSource: ViewerLoginSource.WEB_GUEST,
      });
      const r = await service.checkColumnViewerToken(rid, token);
      expect(r).toEqual({ expired: false });
    });

    it('guestViewerId 与 token 内 id 不一致 → expired', async () => {
      videoColumnRepo.findOne.mockResolvedValue({
        rid,
        publishChannel: 'web',
      });
      const viewerId = '22222222-2222-4222-8222-222222222222';
      redisMock.get.mockResolvedValue(
        JSON.stringify({ jwtType: 'viewer', id: viewerId, isGuestToken: true }),
      );
      viewerService.findViewerById.mockResolvedValue({
        id: viewerId,
        loginSource: ViewerLoginSource.WEB_GUEST,
      });
      const r = await service.checkColumnViewerToken(
        rid,
        token,
        '33333333-3333-4333-8333-333333333333',
      );
      expect(r).toEqual({ expired: true });
    });
  });
});
