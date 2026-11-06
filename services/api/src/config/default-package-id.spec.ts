/**
 * Run: NODE_ENV=preRelease npx jest src/config/default-package-id.spec.ts --testTimeout=15000
 */
describe('defaultPackageId', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  it('preRelease uses cuplayer free packagetype 49', () => {
    process.env.NODE_ENV = 'preRelease';
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: config } = require('./index') as {
      default: { defaultPackageId: number };
    };
    expect(config.defaultPackageId).toBe(49);
  });

  it('kingswayIntegration defaultPackageId is 49', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { kingswayIntegration } = require('./integration') as {
      kingswayIntegration: { defaultPackageId: number };
    };
    expect(kingswayIntegration.defaultPackageId).toBe(49);
  });
});
