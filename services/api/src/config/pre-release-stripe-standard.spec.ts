describe('Stripe deployment configuration without embedded account identifiers', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { ...original, NODE_ENV: 'preRelease', DEPLOY_MODE: 'cloud' };
    for (const name of ['STRIPE_PUBLIC_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_PRICE_STANDARD', 'STRIPE_PRICE_PREMIUM']) delete process.env[name];
    jest.resetModules();
  });
  afterEach(() => { process.env = original; jest.resetModules(); });

  it('loads configured test keys and both prices in preRelease', () => {
    Object.assign(process.env, {
      STRIPE_PUBLIC_KEY: ' pk_test_unit ', STRIPE_SECRET_KEY: ' sk_test_unit ',
      STRIPE_WEBHOOK_SECRET: ' whsec_unit ', STRIPE_PRICE_STANDARD: ' price_unit_standard ', STRIPE_PRICE_PREMIUM: ' price_unit_premium ',
    });
    expect(require('./index').default.payConfig).toEqual({
      publicKey: 'pk_test_unit', privateKey: 'sk_test_unit', endpointSecret: 'whsec_unit',
      stripePrices: { standard: 'price_unit_standard', premium: 'price_unit_premium' },
    });
  });

  it('uses configured production prices without injecting an old account price', () => {
    process.env.NODE_ENV = 'production';
    Object.assign(process.env, { STRIPE_PRICE_STANDARD: 'price_prod_unit', STRIPE_PRICE_PREMIUM: 'price_premium_unit' });
    expect(require('./index').default.payConfig.stripePrices).toEqual({ standard: 'price_prod_unit', premium: 'price_premium_unit' });
  });

  it('leaves missing cloud credentials and prices empty instead of inventing defaults', () => {
    expect(require('./index').default.payConfig).toEqual({
      publicKey: '', privateKey: '', endpointSecret: '', stripePrices: { standard: '', premium: '' },
    });
  });

  it('keeps private billing disabled and keys empty even if Stripe variables are present', () => {
    process.env.DEPLOY_MODE = 'private';
    Object.assign(process.env, {
      STRIPE_PUBLIC_KEY: 'pk_test_unit', STRIPE_SECRET_KEY: 'sk_test_unit', STRIPE_WEBHOOK_SECRET: 'whsec_unit',
      STRIPE_PRICE_STANDARD: 'price_unit_standard', STRIPE_PRICE_PREMIUM: 'price_unit_premium',
    });
    const config = require('./index').default;
    expect(config.billingEnabled).toBe(false);
    expect(config.payConfig).toEqual({ publicKey: '', privateKey: '', endpointSecret: '', stripePrices: { standard: '', premium: '' } });
  });
});
