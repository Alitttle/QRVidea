import { Test, TestingModule } from '@nestjs/testing';
import {
  MaterialCdnOriginService,
  OssProxyResult,
} from './material-cdn-origin.service';
import { UserResourceAvailableService } from '../resource-check/user-resource-available-service';

const mockUserResourceAvailableService = {
  isFlowAvailableByUserId: jest.fn(),
};

describe('MaterialCdnOriginService', () => {
  let service: MaterialCdnOriginService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MaterialCdnOriginService,
        {
          provide: UserResourceAvailableService,
          useValue: mockUserResourceAvailableService,
        },
      ],
    }).compile();

    service = module.get<MaterialCdnOriginService>(MaterialCdnOriginService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('extractUserId', () => {
    it('should extract userId from standard path', () => {
      expect(
        service.extractUserId(
          'p7db5b91c3/uploadmaterial/20260225/file.webp',
        ),
      ).toBe('p7db5b91c3');
    });

    it('should extract userId from path with leading slash', () => {
      expect(
        service.extractUserId(
          '/p7db5b91c3/uploadmaterial/20260225/file.webp',
        ),
      ).toBe('p7db5b91c3');
    });

    it('should return null for path without slash', () => {
      expect(service.extractUserId('file.webp')).toBeNull();
    });

    it('should return null for empty path', () => {
      expect(service.extractUserId('')).toBeNull();
    });

    it('should return null for single slash', () => {
      expect(service.extractUserId('/')).toBeNull();
    });
  });

  describe('isFlowAvailable', () => {
    it('should return true when flow is available', async () => {
      mockUserResourceAvailableService.isFlowAvailableByUserId.mockResolvedValue(
        true,
      );
      expect(await service.isFlowAvailable('user1')).toBe(true);
      expect(
        mockUserResourceAvailableService.isFlowAvailableByUserId,
      ).toHaveBeenCalledWith('user1');
    });

    it('should return false when flow is not available', async () => {
      mockUserResourceAvailableService.isFlowAvailableByUserId.mockResolvedValue(
        false,
      );
      expect(await service.isFlowAvailable('user1')).toBe(false);
    });
  });

  describe('fetchFromOss', () => {
    it('should fetch from OSS and return stream result', async () => {
      const { ReadableStream } = await import('stream/web');
      const mockBody = new ReadableStream({
        start(controller: ReadableStreamDefaultController) {
          controller.close();
        },
      });
      const mockHeaders = new Map([
        ['content-type', 'image/webp'],
        ['content-length', '1024'],
      ]);
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        headers: { get: (k: string) => mockHeaders.get(k) || null },
        body: mockBody,
      }) as jest.Mock;

      const result: OssProxyResult = await service.fetchFromOss(
        'p7db5b91c3/uploadmaterial/20260225/file.webp',
      );

      expect(result.status).toBe(200);
      expect(result.headers['content-type']).toBe('image/webp');
      expect(result.headers['content-length']).toBe('1024');
      expect(result.body).not.toBeNull();
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          'cuplayer-material.oss-cn-shenzhen.aliyuncs.com/p7db5b91c3/uploadmaterial/20260225/file.webp',
        ),
      );
    });

    it('should strip leading slash from path', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        status: 200,
        headers: { get: () => null },
        body: null,
      }) as jest.Mock;

      await service.fetchFromOss('/p7db5b91c3/uploadmaterial/file.webp');

      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining(
          'cuplayer-material.oss-cn-shenzhen.aliyuncs.com/p7db5b91c3/uploadmaterial/file.webp',
        ),
      );
    });

    it('should return 502 when fetch throws', async () => {
      global.fetch = jest
        .fn()
        .mockRejectedValue(new Error('network error')) as jest.Mock;

      const result = await service.fetchFromOss('test/file.webp');

      expect(result.status).toBe(502);
      expect(result.body).toBeNull();
    });
  });
});
