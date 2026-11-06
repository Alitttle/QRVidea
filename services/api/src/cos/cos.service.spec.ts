import { Test, TestingModule } from '@nestjs/testing';
import { Readable } from 'stream';
import { CosService } from './cos.service';
import { Redis } from 'ioredis';

const mockPutObject = jest.fn();

jest.mock('cos-nodejs-sdk-v5', () => {
  return jest.fn().mockImplementation(() => ({
    putObject: (...args: unknown[]) => mockPutObject(...args),
    deleteObject: jest.fn(),
  }));
});

const mockGetTencentCosStsCredential = jest.fn();

jest.mock('../common/tencent-cos-credential', () => ({
  getTencentCosStsCredential: (...args: unknown[]) =>
    mockGetTencentCosStsCredential(...args),
  formatStsForClient: jest.requireActual('../common/tencent-cos-credential')
    .formatStsForClient,
}));

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    deployMode: 'cloud',
    materialCdnDomain: 'test-material.cuplayer.net',
    cosConfig: {
      secretId: 'test-secret-id',
      secretKey: 'test-secret-key',
      durationSeconds: 1800,
      vod: {
        video: {
          bucket: 'test-vod-src-1250000000',
          region: 'ap-guangzhou',
          host: 'test-vod-src.cos.ap-guangzhou.myqcloud.com',
          allowPrefix: 'uploadvideo/*',
        },
        mp4: {
          bucket: 'test-vod-mp4-1250000000',
          region: 'ap-guangzhou',
          host: 'video.test.cuplayer.net',
          allowPrefix: '*',
        },
      },
      material: {
        bucket: 'test-material-bucket-1250000000',
        region: 'ap-guangzhou',
        host: 'material.test.cuplayer.net',
        allowPrefix: '*',
      },
    },
  },
}));

import { StorageProviderFactory } from '../storage/storage-provider.factory';
import { TencentCosProvider } from '../storage/tencent-cos.provider';

describe('CosService', () => {
  let service: CosService;
  let mockRedis: Redis;

  const mockSts = {
    credentials: {
      tmpSecretId: 'tmp-id',
      tmpSecretKey: 'tmp-key',
      sessionToken: 'tmp-token',
    },
    startTime: 1700000000,
    expiredTime: 1700001800,
  };

  beforeEach(async () => {
    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
    } as unknown as Redis;

    mockGetTencentCosStsCredential.mockResolvedValue(mockSts);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CosService,
        StorageProviderFactory,
        TencentCosProvider,
        {
          provide: 'default_IORedisModuleConnectionToken',
          useValue: mockRedis,
        },
      ],
    }).compile();
    service = module.get<CosService>(CosService);
  });

  afterEach(() => {
    mockGetTencentCosStsCredential.mockReset();
    mockPutObject.mockReset();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getUploadCredential', () => {
    it('should return success when credential is valid', async () => {
      (mockRedis.get as jest.Mock).mockResolvedValue(null);

      const result = await service.getUploadCredential();

      expect(result.success).toBe(true);
      const data = result.data as Record<string, string>;
      expect(data.accessKeyId).toBe('tmp-id');
      expect(data.accessKeySecret).toBe('tmp-key');
      expect(data.securityToken).toBe('tmp-token');
      expect(data.bucket).toBe('test-vod-src-1250000000');
      expect(data.region).toBe('ap-guangzhou');
      expect(data.domain).toBe('test-vod-src.cos.ap-guangzhou.myqcloud.com');
      expect(data.host).toBe('test-vod-src.cos.ap-guangzhou.myqcloud.com');
      expect(data.dir).toMatch(/^uploadvideo\//);
      expect(mockRedis.set).toHaveBeenCalled();
    });

    it('should return fail when credential is missing', async () => {
      (mockRedis.get as jest.Mock).mockResolvedValue(null);
      mockGetTencentCosStsCredential.mockResolvedValue(undefined);

      const result = await service.getUploadCredential();

      expect(result.success).toBe(false);
    });
  });

  describe('getMeterialCredential', () => {
    it('returns the tencent material bucket and region for the admin COS client', async () => {
      (mockRedis.get as jest.Mock).mockResolvedValue(null);

      const result = await service.getMeterialCredential('user-1', true, 'pdf');

      expect(result.success).toBe(true);
      const data = result.data as Record<string, string>;
      expect(data.bucket).toBe('test-material-bucket-1250000000');
      expect(data.region).toBe('ap-guangzhou');
      expect(data.endpoint).toBe('ap-guangzhou');
      expect(data.domain).toBe('material.test.cuplayer.net');
      expect(data.cdnDomain).toBe('test-material.cuplayer.net');
      expect(data.dir).toMatch(/^user-1\/uploadmaterial\/\d{8}\/$/);
      expect(data.maxFileSize).toBeGreaterThan(0);
    });
  });

  describe('getMaterialReplaceUpload', () => {
    it('returns the tencent material bucket so the admin can upload the temp object', async () => {
      (mockRedis.get as jest.Mock).mockResolvedValue(null);

      const result = await service.getMaterialReplaceUpload({
        userId: 'user-1',
        materialId: 'mid-1',
        targetKey: 'user-1/uploadmaterial/20260101/mid-1.pdf',
        type: 'pdf',
      });

      expect(result.success).toBe(true);
      const data = result.data as {
        tempKey: string;
        upload: Record<string, string>;
      };
      expect(data.tempKey).toMatch(
        /^user-1\/uploadmaterial\/\d{8}\/replace-tmp\/mid-1-.+\.pdf$/,
      );
      expect(data.upload.bucket).toBe('test-material-bucket-1250000000');
      expect(data.upload.region).toBe('ap-guangzhou');
      expect(data.upload.endpoint).toBe('ap-guangzhou');
      expect(data.upload.domain).toBe('material.test.cuplayer.net');
    });
  });

  describe('getDir', () => {
    it('should return correct dir format', () => {
      const dir = service.getDir();
      expect(dir).toMatch(/^uploadvideo\/[0-9]{8}\/$/);
    });
  });

  describe('parseMaterialObjectKey', () => {
    it('should parse object key from full COS url', () => {
      const url =
        'https://material.test.cuplayer.net/user1/uploadmaterial/20250612/custom-page/page-id/draft-preview-123.html';
      const key = service.parseMaterialObjectKey(url);
      expect(key).toBe(
        'user1/uploadmaterial/20250612/custom-page/page-id/draft-preview-123.html',
      );
    });

    it('should return null for invalid url', () => {
      const key = service.parseMaterialObjectKey('not-a-valid-url');
      expect(key).toBeNull();
    });
  });

  describe('uploadVodCoverImage', () => {
    it('should upload readable stream to material bucket', async () => {
      const stream = Readable.from([Buffer.from('fake-jpeg')]);
      mockPutObject.mockImplementation((_params, cb) => cb(null, {}));

      const url = await service.uploadVodCoverImage('user-1', 'vid-1', stream);

      expect(url).toBe(
        'https://material.test.cuplayer.net/user-1/vod/vid-1/cover.jpg',
      );
      expect(mockPutObject).toHaveBeenCalledWith(
        expect.objectContaining({
          Bucket: 'test-material-bucket-1250000000',
          Region: 'ap-guangzhou',
          Key: 'user-1/vod/vid-1/cover.jpg',
          ContentType: 'image/jpeg',
        }),
        expect.any(Function),
      );
    });
  });

  describe('uploadPublicImage', () => {
    it('should upload watermark png to material bucket CDN host', async () => {
      mockPutObject.mockImplementation((_params, cb) => cb(null, {}));

      const url = await service.uploadPublicImage(
        'user-1/watermark/water_user-1.png',
        Buffer.from('png'),
        'image/png',
      );

      expect(url).toBe(
        'https://material.test.cuplayer.net/user-1/watermark/water_user-1.png',
      );
      expect(mockPutObject).toHaveBeenCalledWith(
        expect.objectContaining({
          Bucket: 'test-material-bucket-1250000000',
          Key: 'user-1/watermark/water_user-1.png',
          ContentType: 'image/png',
        }),
        expect.any(Function),
      );
    });
  });
});
