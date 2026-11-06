import { StorageProviderFactory } from './storage-provider.factory';
import { RustfsProvider } from './rustfs.provider';
import { TencentCosProvider } from './tencent-cos.provider';
import config from '../config';

jest.mock('../config', () => ({
  __esModule: true,
  default: {
    deployMode: 'cloud',
    rustfsConfig: {
      internalEndpoint: 'http://rustfs:9000',
      publicEndpoint: 'http://127.0.0.1:9000',
      accessKey: 'ak',
      secretKey: 'sk',
      region: 'us-east-1',
      buckets: { video: 'v', mp4: 'm', material: 'mat' },
    },
    cosConfig: {
      vod: {
        video: {
          bucket: 'b',
          region: 'ap-guangzhou',
          secretId: 'id',
          secretKey: 'key',
          allowPrefix: '*',
        },
        mp4: {
          bucket: 'b2',
          region: 'ap-guangzhou',
          secretId: 'id',
          secretKey: 'key',
        },
      },
      material: {
        bucket: 'mat',
        region: 'ap-guangzhou',
        secretId: 'id',
        secretKey: 'key',
      },
    },
  },
}));

describe('StorageProviderFactory', () => {
  it('returns TencentCosProvider in cloud mode', () => {
    (config as { deployMode: string }).deployMode = 'cloud';
    const factory = new StorageProviderFactory();
    expect(factory.getProvider()).toBeInstanceOf(TencentCosProvider);
  });

  it('returns RustfsProvider in private mode', () => {
    (config as { deployMode: string }).deployMode = 'private';
    const factory = new StorageProviderFactory();
    expect(factory.getProvider()).toBeInstanceOf(RustfsProvider);
  });
});
