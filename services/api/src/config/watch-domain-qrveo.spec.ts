/**
 * Run: NODE_ENV=preRelease npx jest src/config/watch-domain-qrveo.spec.ts --testTimeout=15000
 */
describe('watchDomain QRVeo hosts', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  it('preRelease uses pre-v.qrveo.com', () => {
    process.env.NODE_ENV = 'preRelease';
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: config } = require('./index') as {
      default: { watchDomain: string };
    };

    expect(config.watchDomain).toBe('https://pre-v.qrveo.com');
  });

  it('production uses v.qrveo.com', () => {
    process.env.NODE_ENV = 'production';
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: config } = require('./index') as {
      default: { watchDomain: string };
    };

    expect(config.watchDomain).toBe('https://v.qrveo.com');
  });
});
