import { Test, TestingModule } from '@nestjs/testing';
import { MaterialCdnService } from './material-cdn.service';
import { MATERIAL_CDN_REFRESH_QUEUE } from '../common/redisStaticVal';

const mockRpush = jest.fn().mockResolvedValue(1);
const mockLrange = jest.fn().mockResolvedValue([]);
const mockLtrim = jest.fn().mockResolvedValue('OK');

const redisMock = {
  rpush: mockRpush,
  lrange: mockLrange,
  ltrim: mockLtrim,
};

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    imageAliyunConfig: {
      accessKey: 'test-ak',
      secretKey: 'test-sk',
      spaceName: 'test-space',
    },
    materialCdnDomain: 'test-material.cuplayer.net',
  },
}));

describe('MaterialCdnService', () => {
  let service: MaterialCdnService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialCdnService,
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: redisMock,
        },
      ],
    }).compile();

    service = module.get<MaterialCdnService>(MaterialCdnService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('enqueue', () => {
    it('should push valid URLs to Redis queue', async () => {
      await service.enqueue([
        'https://example.com/a',
        'https://example.com/b',
      ]);

      expect(mockRpush).toHaveBeenCalledWith(
        MATERIAL_CDN_REFRESH_QUEUE,
        'https://example.com/a',
        'https://example.com/b',
      );
    });

    it('should skip empty and non-string URLs', async () => {
      await service.enqueue([
        'https://valid.com/x',
        '',
        '  \n  ',
        'https://valid.com/y',
      ]);

      expect(mockRpush).toHaveBeenCalledWith(
        MATERIAL_CDN_REFRESH_QUEUE,
        'https://valid.com/x',
        'https://valid.com/y',
      );
    });

    it('should not call rpush when no valid URLs', async () => {
      await service.enqueue([]);
      await service.enqueue(['', '  ']);

      expect(mockRpush).not.toHaveBeenCalled();
    });
  });

  describe('flush', () => {
    it('should do nothing when queue is empty', async () => {
      mockLrange.mockResolvedValue([]);

      await service.flush();

      expect(mockLtrim).not.toHaveBeenCalled();
    });

    it('should pop URLs, dedup, batch and call CreateCdnRefreshTask', async () => {
      const urls = ['https://a.com/1', 'https://a.com/2'];
      mockLrange.mockResolvedValue(urls);
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            ResponseMetadata: {},
            Result: { TaskId: 'task-1' },
          }),
      });
      global.fetch = mockFetch;

      await service.flush();

      expect(mockLrange).toHaveBeenCalledWith(
        MATERIAL_CDN_REFRESH_QUEUE,
        0,
        1999,
      );
      expect(mockLtrim).toHaveBeenCalledWith(
        MATERIAL_CDN_REFRESH_QUEUE,
        2000,
        -1,
      );
      expect(mockFetch).toHaveBeenCalled();
      expect(mockFetch.mock.calls[0][0]).toContain('vod.volcengineapi.com');
      expect(mockFetch.mock.calls[0][0]).toContain('CreateCdnRefreshTask');
    });

    it('should batch URLs (max 100 per batch, max 20 batches per flush)', async () => {
      const many = Array.from({ length: 150 }, (_, i) => `https://c.com/${i}`);
      mockLrange.mockResolvedValue(many);
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({ ResponseMetadata: {}, Result: {} }),
      });
      global.fetch = mockFetch;

      await service.flush();

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockFetch.mock.calls[0][0]).toContain('CreateCdnRefreshTask');
      expect(mockFetch.mock.calls[1][0]).toContain('CreateCdnRefreshTask');
    });
  });

  describe('refreshUserDirectories', () => {
    it('should do nothing when userIds is empty', async () => {
      const mockFetch = jest.fn();
      global.fetch = mockFetch;

      await service.refreshUserDirectories([]);

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('should call CreateCdnRefreshTask with refresh_dir type', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({ ResponseMetadata: {}, Result: {} }),
      });
      global.fetch = mockFetch;

      await service.refreshUserDirectories(['user1', 'user2']);

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const calledUrl = mockFetch.mock.calls[0][0] as string;
      expect(calledUrl).toContain('CreateCdnRefreshTask');
      expect(calledUrl).toContain(encodeURIComponent('refresh_dir'));
    });

    it('should build correct directory URLs with trailing slash', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({ ResponseMetadata: {}, Result: {} }),
      });
      global.fetch = mockFetch;

      await service.refreshUserDirectories(['p7db5b91c3']);

      const calledUrl = mockFetch.mock.calls[0][0] as string;
      expect(calledUrl).toContain(
        encodeURIComponent('https://test-material.cuplayer.net/p7db5b91c3/'),
      );
    });

    it('should batch user IDs (max 100 per batch)', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({ ResponseMetadata: {}, Result: {} }),
      });
      global.fetch = mockFetch;

      const users = Array.from({ length: 150 }, (_, i) => `user${i}`);
      await service.refreshUserDirectories(users);

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should continue processing when a batch fails', async () => {
      const mockFetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              ResponseMetadata: {
                Error: { Code: 'InternalError', Message: 'fail' },
              },
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({ ResponseMetadata: {}, Result: {} }),
        });
      global.fetch = mockFetch;

      const users = Array.from({ length: 150 }, (_, i) => `user${i}`);
      await service.refreshUserDirectories(users);

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });
});
