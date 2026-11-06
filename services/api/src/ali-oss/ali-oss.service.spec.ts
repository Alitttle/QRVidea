import { Test, TestingModule } from '@nestjs/testing';
import OSS from 'ali-oss';
import AliClient from '../common/ali-credential';
import { AliOssService } from './ali-oss.service';
import { BUCKETS } from './ali-oss-bucket';

const OSSMock = OSS as jest.MockedFunction<typeof OSS>;

describe('AliOssService', () => {
  let service: AliOssService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [AliOssService],
    }).compile();

    service = module.get<AliOssService>(AliOssService);
    OSSMock.mockClear();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('STS OSS client', () => {
    const mockCredentials = {
      credentials: {
        accessKeyId: 'test-ak',
        accessKeySecret: 'test-sk',
        securityToken: 'test-token',
      },
    };

    beforeEach(() => {
      jest
        .spyOn(AliClient, 'getCredential')
        .mockResolvedValue(mockCredentials as any);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should pass refreshSTSToken when creating OSS client via delete', async () => {
      const deleteMulti = jest.fn().mockResolvedValue({});
      OSSMock.mockImplementation(() => ({ deleteMulti }) as any);

      await service.delete(BUCKETS.CUPLAYER_MATERIAL, 'path/to/file.html');

      expect(OSSMock).toHaveBeenCalledTimes(1);
      const options = OSSMock.mock.calls[0][0];
      expect(options.stsToken).toBe('test-token');
      expect(options.refreshSTSTokenInterval).toBe(5 * 60 * 1000);
      expect(typeof options.refreshSTSToken).toBe('function');
    });

    it('refreshSTSToken should fetch new credentials from AliClient', async () => {
      const deleteMulti = jest.fn().mockResolvedValue({});
      OSSMock.mockImplementation(() => ({ deleteMulti }) as any);

      await service.delete(BUCKETS.CUPLAYER_MATERIAL, 'path/to/file.html');

      const options = OSSMock.mock.calls[0][0];
      jest.spyOn(AliClient, 'getCredential').mockResolvedValue({
        credentials: {
          accessKeyId: 'refreshed-ak',
          accessKeySecret: 'refreshed-sk',
          securityToken: 'refreshed-token',
        },
      } as any);

      const refreshed = await options.refreshSTSToken();

      expect(refreshed).toEqual({
        accessKeyId: 'refreshed-ak',
        accessKeySecret: 'refreshed-sk',
        stsToken: 'refreshed-token',
      });
      expect(AliClient.getCredential).toHaveBeenCalledTimes(2);
    });

    it('refreshSTSToken should throw when credentials are missing', async () => {
      const deleteMulti = jest.fn().mockResolvedValue({});
      OSSMock.mockImplementation(() => ({ deleteMulti }) as any);

      await service.delete(BUCKETS.CUPLAYER_MATERIAL, 'path/to/file.html');

      const options = OSSMock.mock.calls[0][0];
      jest.spyOn(AliClient, 'getCredential').mockResolvedValue(undefined);

      await expect(options.refreshSTSToken()).rejects.toThrow(
        'Failed to get Aliyun credentials',
      );
    });
  });
});
