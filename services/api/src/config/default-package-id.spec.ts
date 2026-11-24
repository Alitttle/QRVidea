describe('private default package consistency', () => {
  const original = process.env;
  afterEach(() => { process.env = original; jest.resetModules(); });

  it('uses the declared private package in preRelease', () => {
    process.env = { ...original, NODE_ENV: 'preRelease', DEPLOY_MODE: 'private' };
    jest.resetModules();
    const config = require('./index').default;
    const { PRIVATE_DEFAULT_PACKAGE_ID } = require('./private');
    expect(config.defaultPackageId).toBe(PRIVATE_DEFAULT_PACKAGE_ID);
    expect(config.defaultPackageId).toBe(9000);
  });

  it('keeps the sanitized integration package consistent with the private entitlement', () => {
    const { kingswayIntegration } = require('./integration');
    const { PRIVATE_DEFAULT_PACKAGE_ID } = require('./private');
    const { getEntitlementByPackagetypeId } = require('../user/config/package-entitlements.config');
    expect(kingswayIntegration.defaultPackageId).toBe(PRIVATE_DEFAULT_PACKAGE_ID);
    expect(getEntitlementByPackagetypeId(PRIVATE_DEFAULT_PACKAGE_ID).isFreeTier).toBe(false);
  });
});
