import { resolveCheckoutFrontEndBase } from '../billing/payment/stripe/stripe-checkout-return-origin';

describe('sanitized frontend return origin configuration', () => {
  const original = process.env;
  afterEach(() => { process.env = original; jest.resetModules(); });

  it('does not trust former deployment hosts and returns to the configured frontend', () => {
    process.env = { ...original, NODE_ENV: 'preRelease', DEPLOY_MODE: 'cloud', FRONT_END_URL: 'https://console.example.test/app/' };
    jest.resetModules();
    const config = require('./index').default;
    expect(config.allowReferer).toEqual([]);
    expect(resolveCheckoutFrontEndBase({
      returnOrigin: 'https://untrusted.example.test', allowReferer: config.allowReferer, fallback: config.frontEndUrl,
    })).toBe('https://console.example.test/app');
  });
});
