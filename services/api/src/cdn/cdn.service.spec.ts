jest.mock('../config', () => ({
  __esModule: true,
  default: {
    cdnEnabled: true,
    deployMode: 'cloud',
  },
}));

import { Test, TestingModule } from '@nestjs/testing';
import config from '../config';
import { CdnService } from './cdn.service';

describe('CdnService', () => {
  let service: CdnService;

  beforeEach(async () => {
    (config as { cdnEnabled: boolean }).cdnEnabled = true;
    const module: TestingModule = await Test.createTestingModule({
      providers: [CdnService],
    }).compile();

    service = module.get<CdnService>(CdnService);
  });

  describe('CDN credentials', () => {
    const originalEnv = { ...process.env };

    afterEach(() => {
      process.env = { ...originalEnv };
    });

    it('reads credentials from the server environment', () => {
      process.env.WANGSU_CDN_ACCESS_KEY = 'test-access-key';
      process.env.WANGSU_CDN_SECRET_KEY = 'test-secret-key';
      expect(service.CDNConfig).toEqual({
        AccessKey: 'test-access-key',
        SecretKey: 'test-secret-key',
      });
    });

    it('has no built-in credentials when the environment is unset', () => {
      delete process.env.WANGSU_CDN_ACCESS_KEY;
      delete process.env.WANGSU_CDN_SECRET_KEY;
      expect(service.CDNConfig).toEqual({ AccessKey: '', SecretKey: '' });
    });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('del no-ops when cdnEnabled is false', async () => {
    (config as { cdnEnabled: boolean }).cdnEnabled = false;
    const fetchSpy = jest.spyOn(global, 'fetch');
    const result = await service.del(['https://cdn.example/a.mp4']);
    expect(result).toEqual({ skipped: true });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});
