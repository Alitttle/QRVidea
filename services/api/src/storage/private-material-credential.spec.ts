import config from '../config';
import { CosService, resolveMaterialMaxFileSize } from '../cos/cos.service';
import { RustfsProvider } from './rustfs.provider';

describe('private material upload grants enforce the advertised type and trial limits', () => {
  const originalMode = config.deployMode;
  const provider = Object.create(RustfsProvider.prototype) as RustfsProvider;
  const service = Object.create(CosService.prototype) as CosService;
  beforeEach(() => {
    config.deployMode = 'private';
    Object.assign(provider, { rustfs: { publicEndpoint: 'https://storage.test', region: 'us-east-1', accessKey: 'fixture-access', secretKey: 'fixture-not-production', buckets: { material: 'vod-material' } } });
    Object.assign(service, { storageFactory: { getProvider: () => provider } });
  });
  afterEach(() => { config.deployMode = originalMode; });

  it.each(['image', 'audio', 'pdf'] as const)('matches the %s type limit in both the response and the signed policy', async type => {
    const result = await service.getMeterialCredential('owner', true, type);
    const data = result.data as any;
    expect(result.success).toBe(true);
    expect(data.maxFileSize).toBe(resolveMaterialMaxFileSize(type));
    const policy = JSON.parse(Buffer.from(data.postPolicy.fields.policy, 'base64').toString());
    expect(policy.conditions).toContainEqual(['content-length-range', 1, data.maxFileSize]);
    expect(JSON.stringify(data)).not.toContain('fixture-not-production');
  });

  it.each(['image', 'audio', 'pdf'] as const)('enforces the smaller of the %s limit and the trial allowance', async type => {
    const trialLimit = 100 * 1024 ** 2;
    const result = await service.getMeterialCredential('owner', false, type, trialLimit);
    const data = result.data as any;
    expect(result.success).toBe(true);
    expect(data.maxFileSize).toBe(Math.min(resolveMaterialMaxFileSize(type), trialLimit));
    const policy = JSON.parse(Buffer.from(data.postPolicy.fields.policy, 'base64').toString());
    expect(policy.conditions).toContainEqual(['content-length-range', 1, data.maxFileSize]);
    expect(policy.conditions).toContainEqual(['starts-with', '$key', data.dir]);
    expect(data.dir).toMatch(/^owner\/uploadmaterial\/[\w-]+\/$/);
  });

  it('preserves the untyped response and still bounds trial grants', async () => {
    const result = await service.getMeterialCredential('owner', true, undefined, 4096);
    const data = result.data as any;
    expect(data).not.toHaveProperty('maxFileSize');
    const policy = JSON.parse(Buffer.from(data.postPolicy.fields.policy, 'base64').toString());
    expect(policy.conditions).toContainEqual(['content-length-range', 1, 4096]);
  });
});
