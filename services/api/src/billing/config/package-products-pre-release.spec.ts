/**
 * Run: NODE_ENV=preRelease npx jest src/billing/config/package-products-pre-release.spec.ts --testTimeout=15000
 */
describe('PACKAGE_PRODUCTS preRelease Mexico-Test', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  it('standard tier is 1 MXN Mexico-Test on preRelease', () => {
    process.env.NODE_ENV = 'preRelease';
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PACKAGE_PRODUCTS } = require('./package-products.config') as {
      PACKAGE_PRODUCTS: Array<{
        productId: number;
        nameKey: string;
        priceMxn: number;
        originalPriceMxn: number;
      }>;
    };
    const standard = PACKAGE_PRODUCTS.find((p) => p.productId === 1);
    expect(standard).toMatchObject({
      nameKey: 'account_upgrade.plan_mexico_test',
      priceMxn: 1,
      originalPriceMxn: 1,
    });
    const premium = PACKAGE_PRODUCTS.find((p) => p.productId === 2);
    expect(premium?.priceMxn).toBe(3999);
  });
});
