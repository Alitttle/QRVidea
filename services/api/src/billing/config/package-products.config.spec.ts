import {
  getPackageProductByProductId,
  PACKAGE_PRODUCTS,
} from './package-products.config';

describe('package-products.config', () => {
  it('maps frontend productId to packagetypeId', () => {
    expect(getPackageProductByProductId(1)?.packagetypeId).toBe(124);
    expect(getPackageProductByProductId(2)?.packagetypeId).toBe(118);
  });

  it('defines two purchasable Mexico tiers', () => {
    expect(PACKAGE_PRODUCTS).toHaveLength(2);
    expect(PACKAGE_PRODUCTS.map((p) => p.stripePriceKey)).toEqual([
      'standard',
      'premium',
    ]);
  });
});
