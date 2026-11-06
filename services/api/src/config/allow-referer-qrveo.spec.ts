/**
 * Run: NODE_ENV=preRelease npx jest src/config/allow-referer-qrveo.spec.ts --testTimeout=15000
 */
describe('allowReferer QRVeo domains', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.resetModules();
  });

  it('preRelease allows pre-console.qrveo.com referer', () => {
    process.env.NODE_ENV = 'preRelease';
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: config } = require('./index') as {
      default: { allowReferer: string[] };
    };

    expect(
      config.allowReferer.some((item) =>
        'https://pre-console.qrveo.com/#/register'.includes(item),
      ),
    ).toBe(true);
    expect(config.allowReferer).toEqual(
      expect.arrayContaining([
        'https://pre-console.qrveo.com',
        'https://qrveo-admin-pre.pages.dev',
      ]),
    );
  });
});
