/**
 * Run: NODE_ENV=preRelease npx jest src/config/pre-release-stripe-standard.spec.ts --testTimeout=15000
 */
describe('preRelease Mexico-Test standard stripe price', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  it('replaces standard with Mexico-Test 1 MXN price; premium unchanged', () => {
    process.env.NODE_ENV = 'preRelease';
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: config } = require('./index') as {
      default: {
        payConfig: { stripePrices: { standard: string; premium: string } };
      };
    };
    expect(config.payConfig.stripePrices).toEqual({
      standard: 'price_1U3A6tLpUmeMxKhjw9SQquJM',
      premium: 'price_1TlfvmLpUmeMxKhjbSQn6rEq',
    });
  });

  it('production standard price stays the live 1399 MXN plan', () => {
    process.env.NODE_ENV = 'production';
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: config } = require('./index') as {
      default: {
        payConfig: { stripePrices: { standard: string; premium: string } };
      };
    };
    expect(config.payConfig.stripePrices.standard).toBe(
      'price_1TlfpELpUmeMxKhjk0kehEiD',
    );
  });
});
