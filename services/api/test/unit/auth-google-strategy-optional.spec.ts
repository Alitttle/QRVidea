import 'reflect-metadata';

describe('optional GoogleStrategy registration', () => {
  const original = process.env;
  afterEach(() => { process.env = original; jest.resetModules(); });

  it.each([
    ['', '', '', false],
    ['unit-client', '', 'https://login.example.test/callback', false],
    ['unit-client', 'unit-secret', '', false],
    ['', 'unit-secret', 'https://login.example.test/callback', false],
    ['unit-client', 'unit-secret', 'https://login.example.test/callback', true],
  ])('requires a complete OAuth configuration: client=%s secret=%s callback=%s', (clientId, clientSecret, redirectUri, enabled) => {
    jest.isolateModules(() => {
      const config = require('../../src/config').default;
      Object.assign(config.googleConfig, { clientId, clientSecret, redirectUri });
      const { AuthModule } = require('../../src/auth/auth.module');
      const { GoogleStrategy } = require('../../src/auth/google.strategy');
      const providers = Reflect.getMetadata('providers', AuthModule);
      expect(providers.includes(GoogleStrategy)).toBe(enabled);
    });
  });

  it('loads explicit OAuth credentials from the private runtime environment', () => {
    process.env = { ...original, GOOGLE_CLIENT_ID: 'unit-client', GOOGLE_CLIENT_SECRET: 'unit-secret', GOOGLE_REDIRECT_URI: 'https://login.example.test/callback' };
    jest.isolateModules(() => {
      const overlay = require('../../src/config/private').default;
      expect(overlay.googleConfig).toMatchObject({ clientId: 'unit-client', clientSecret: 'unit-secret', redirectUri: 'https://login.example.test/callback' });
    });
  });
});
