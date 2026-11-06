import { CORS_ALLOWED_ORIGIN_PATTERN } from '../common/cors-origin';
import { resolveCorsOriginOption } from './cors-origin';

describe('resolveCorsOriginOption', () => {
  it('private deploy allows local and LAN origins without reflecting arbitrary sites', () => {
    const origin = resolveCorsOriginOption({ DEPLOY_MODE: 'private' });
    expect(origin).toBeInstanceOf(RegExp);
    expect(
      (origin as RegExp).test('http://127.0.0.1:8090'),
    ).toBe(true);
    expect(
      (origin as RegExp).test('http://192.168.1.20:8765'),
    ).toBe(true);
    expect((origin as RegExp).test('https://evil.example.com')).toBe(false);
  });

  it('uses an exact environment whitelist when configured', () => {
    expect(
      resolveCorsOriginOption({
        DEPLOY_MODE: 'private',
        CORS_ALLOWED_ORIGINS:
          'https://www.example.com, https://app.example.com, https://watch.example.com/',
      }),
    ).toEqual([
      'https://www.example.com',
      'https://app.example.com',
      'https://watch.example.com',
    ]);
  });

  it('rejects wildcard and invalid configured origins', () => {
    expect(() =>
      resolveCorsOriginOption({ CORS_ALLOWED_ORIGINS: '*' }),
    ).toThrow('must not contain');
    expect(() =>
      resolveCorsOriginOption({ CORS_ALLOWED_ORIGINS: 'ftp://example.com' }),
    ).toThrow('Unsupported CORS origin protocol');
  });

  it('cloud deploy keeps whitelist regex including qrveo.com', () => {
    const origin = resolveCorsOriginOption({ DEPLOY_MODE: 'cloud' });
    expect(origin).toBe(CORS_ALLOWED_ORIGIN_PATTERN);
    expect(origin).toBeInstanceOf(RegExp);
    expect(
      (origin as RegExp).test('https://test-mexico-admin.kingswayvideo.com'),
    ).toBe(true);
    expect((origin as RegExp).test('https://pre-console.qrveo.com')).toBe(
      true,
    );
    expect((origin as RegExp).test('https://foo.pages.dev')).toBe(true);
    expect((origin as RegExp).test('http://43.159.187.77')).toBe(false);
  });

  it('default (no DEPLOY_MODE) is cloud whitelist', () => {
    expect(resolveCorsOriginOption({})).toBe(CORS_ALLOWED_ORIGIN_PATTERN);
  });
});
