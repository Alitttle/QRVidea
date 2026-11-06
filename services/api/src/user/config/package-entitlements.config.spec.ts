import {
  getEntitlementByPackagetypeId,
  isFreeTierPackagetypeId,
} from './package-entitlements.config';

describe('package-entitlements.config', () => {
  const originalDeployMode = process.env.DEPLOY_MODE;

  afterEach(() => {
    if (originalDeployMode === undefined) {
      delete process.env.DEPLOY_MODE;
    } else {
      process.env.DEPLOY_MODE = originalDeployMode;
    }
    jest.resetModules();
  });

  it('returns paid tier entitlements for enterprise packagetype', () => {
    const ent = getEntitlementByPackagetypeId(118);
    expect(ent.videoColumnMaxNum).toBe(100);
    expect(ent.videoEncryptEnabled).toBe(true);
    expect(ent.isFreeTier).toBe(false);
  });

  it('returns free tier for packagetype 49', () => {
    const ent = getEntitlementByPackagetypeId(49);
    expect(ent.albumMaxNum).toBe(1);
    expect(ent.videoColumnMaxNum).toBe(1);
    expect(ent.isFreeTier).toBe(true);
  });

  it('maps Mexico sold packages to column limits', () => {
    expect(getEntitlementByPackagetypeId(49).videoColumnMaxNum).toBe(1);
    expect(getEntitlementByPackagetypeId(124).videoColumnMaxNum).toBe(30);
    expect(getEntitlementByPackagetypeId(118).videoColumnMaxNum).toBe(100);
  });

  it('isFreeTierPackagetypeId uses entitlement for known free packagetype', () => {
    expect(isFreeTierPackagetypeId(49)).toBe(true);
  });

  it('returns private buyout entitlements for packagetype 9000', () => {
    const ent = getEntitlementByPackagetypeId(9000);
    expect(ent.albumMaxNum).toBe(999999);
    expect(ent.videoColumnMaxNum).toBe(999999);
    expect(ent.videoEncryptEnabled).toBe(true);
    expect(ent.isFreeTier).toBe(false);
  });
});
