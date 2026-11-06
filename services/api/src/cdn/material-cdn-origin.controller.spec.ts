import { Test, TestingModule } from '@nestjs/testing';
import { MaterialCdnOriginController } from './material-cdn-origin.controller';
import { MaterialCdnOriginService } from './material-cdn-origin.service';
import { Request, Response } from 'express';

const mockService = {
  extractUserId: jest.fn(),
  isFlowAvailable: jest.fn(),
  fetchFromOss: jest.fn(),
};

const mockRedis = {
  zadd: jest.fn().mockResolvedValue(1),
};

function createMockReq(originalUrl: string): Partial<Request> {
  return { originalUrl };
}

const MATERIAL_OSS_ORIGIN =
  'https://cuplayer-material.oss-cn-shenzhen.aliyuncs.com';

function createMockRes(): Partial<Response> & {
  statusCode: number;
  body: string;
  headers: Record<string, string>;
  redirectUrl?: string;
} {
  const res = {
    statusCode: 200,
    body: '',
    headers: {} as Record<string, string>,
    redirectUrl: undefined as string | undefined,
    status: jest.fn().mockImplementation(function (this: typeof res, code) {
      this.statusCode = code;
      return this;
    }),
    send: jest.fn().mockImplementation(function (this: typeof res, data) {
      this.body = data;
      return this;
    }),
    setHeader: jest
      .fn()
      .mockImplementation(function (
        this: typeof res,
        key: string,
        value: string,
      ) {
        this.headers[key] = value;
      }),
    end: jest.fn(),
    redirect: jest.fn().mockImplementation(function (this: typeof res, url) {
      this.redirectUrl = url;
      this.statusCode = 302;
      return this;
    }),
  };
  return res;
}

describe('MaterialCdnOriginController', () => {
  let controller: MaterialCdnOriginController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MaterialCdnOriginController],
      providers: [
        { provide: MaterialCdnOriginService, useValue: mockService },
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
      ],
    }).compile();

    controller = module.get<MaterialCdnOriginController>(
      MaterialCdnOriginController,
    );
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('handleOrigin', () => {
    it('should return 400 when path is empty', async () => {
      const req = createMockReq('/material-origin/');
      const res = createMockRes();
      mockService.extractUserId.mockReturnValue(null);

      await controller.handleOrigin(req as Request, res as unknown as Response);

      expect(res.statusCode).toBe(400);
    });

    it('should return 400 when userId cannot be extracted', async () => {
      const req = createMockReq('/material-origin/file.webp');
      const res = createMockRes();
      mockService.extractUserId.mockReturnValue(null);

      await controller.handleOrigin(req as Request, res as unknown as Response);

      expect(res.statusCode).toBe(400);
    });

    it('should return 403 when user has no traffic', async () => {
      const req = createMockReq(
        '/material-origin/p7db5b91c3/uploadmaterial/20260225/file.webp',
      );
      const res = createMockRes();
      mockService.extractUserId.mockReturnValue('p7db5b91c3');
      mockService.isFlowAvailable.mockResolvedValue(false);

      await controller.handleOrigin(req as Request, res as unknown as Response);

      expect(res.statusCode).toBe(403);
      expect(mockService.isFlowAvailable).toHaveBeenCalledWith('p7db5b91c3');
    });

    it('should redirect to OSS URL when user has traffic', async () => {
      const req = createMockReq(
        '/material-origin/p7db5b91c3/uploadmaterial/20260225/file.webp',
      );
      const res = createMockRes();
      mockService.extractUserId.mockReturnValue('p7db5b91c3');
      mockService.isFlowAvailable.mockResolvedValue(true);
      mockService.fetchFromOss.mockResolvedValue({});

      await controller.handleOrigin(req as Request, res as unknown as Response);

      const expectedUrl = `${MATERIAL_OSS_ORIGIN}/p7db5b91c3/uploadmaterial/20260225/file.webp`;
      expect(res.statusCode).toBe(302);
      expect(res.redirect).toHaveBeenCalledWith(expectedUrl);
    });

    it('should fail-open when flow check throws', async () => {
      const req = createMockReq(
        '/material-origin/p7db5b91c3/uploadmaterial/20260225/file.webp',
      );
      const res = createMockRes();
      mockService.extractUserId.mockReturnValue('p7db5b91c3');
      mockService.isFlowAvailable.mockRejectedValue(new Error('db error'));
      mockService.fetchFromOss.mockResolvedValue({});

      await controller.handleOrigin(req as Request, res as unknown as Response);

      // fail-open：异常时不返回 403，继续重定向
      const expectedUrl = `${MATERIAL_OSS_ORIGIN}/p7db5b91c3/uploadmaterial/20260225/file.webp`;
      expect(res.statusCode).toBe(302);
      expect(res.redirect).toHaveBeenCalledWith(expectedUrl);
      expect(mockService.fetchFromOss).toHaveBeenCalled();
    });

    it('should redirect to OSS URL regardless of fetchFromOss result', async () => {
      const req = createMockReq(
        '/material-origin/p7db5b91c3/uploadmaterial/20260225/file.webp',
      );
      const res = createMockRes();
      mockService.extractUserId.mockReturnValue('p7db5b91c3');
      mockService.isFlowAvailable.mockResolvedValue(true);
      mockService.fetchFromOss.mockResolvedValue({
        status: 404,
        headers: {},
        body: null,
      });

      await controller.handleOrigin(req as Request, res as unknown as Response);

      const expectedUrl = `${MATERIAL_OSS_ORIGIN}/p7db5b91c3/uploadmaterial/20260225/file.webp`;
      expect(res.statusCode).toBe(302);
      expect(res.redirect).toHaveBeenCalledWith(expectedUrl);
    });
  });
});
