import config from '../../config';
import { EoConfigService } from './eo-config.service';

describe('EoConfigService', () => {
  const service = new EoConfigService();

  it('returns eoConfig from central config', () => {
    expect(service.getConfig()).toEqual(config.eoConfig);
  });

  it('detects zone and credentials from config', () => {
    const original = { ...config.eoConfig };
    Object.assign(config.eoConfig, {
      zoneId: 'zone-1',
      secretId: 'sid',
      secretKey: 'skey',
    });

    expect(service.isZoneConfigured()).toBe(true);
    expect(service.areCredentialsConfigured()).toBe(true);

    Object.assign(config.eoConfig, original);
  });
});
