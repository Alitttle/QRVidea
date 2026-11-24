import { BadRequestException } from '@nestjs/common';
import {
  createGoogleOAuthStateStore,
  googleLoginResultUrl,
  resolveGoogleReturnUrl,
} from './google-oauth-state';
import type { GoogleOauthRequest } from './google-oauth.types';

const admin = 'https://videa.example.test/app/';
const callback = 'https://videa.example.test/backend-api/oauth2/redirect/google';
const returnUrl = `${admin}?auth=login#/login?from=home`;

describe('Google OAuth redirect and browser state', () => {
  const store = createGoogleOAuthStateStore('fixture-secret', callback, admin);

  function start(url = returnUrl) {
    const request = {
      query: { redirectUrl: url },
      res: { cookie: jest.fn(), set: jest.fn() },
    };
    const done = jest.fn();
    store.store(request as unknown as GoogleOauthRequest, 'fixture-verifier', null, null, done);
    const [cookieName, cookieValue, attributes] = request.res.cookie.mock.calls[0];
    return { cookieName, cookieValue, attributes, nonce: done.mock.calls[0][1] };
  }

  function checkState(nonce: unknown, cookies: Record<string, string> = {}) {
    const request = { cookies, res: { clearCookie: jest.fn() } };
    const done = jest.fn();
    const req = request as unknown as GoogleOauthRequest;
    store.verify(req, nonce, done);
    return { req, response: request.res, done };
  }

  it('preserves the configured app base and removes old callback data', () => {
    expect(resolveGoogleReturnUrl(`${admin}?auth=login&token=old#/login?from=home&isNew=true`, admin))
      .toBe(returnUrl);
    expect(resolveGoogleReturnUrl('http://localhost:30081/#/login', 'http://localhost:30081'))
      .toBe('http://localhost:30081/#/login');
  });

  it.each([
    '', 'https://unrelated.example.test/app/#/login', `${admin}separate`,
    'https://videa.example.test/backend-api/', 'https://name@videa.example.test/app/',
    ['/app/'],
  ])('rejects an invalid app return address %s', (url) => {
    expect(() => resolveGoogleReturnUrl(url, admin)).toThrow(BadRequestException);
  });

  it('keeps the session token in the hash, preserving the login intent', () => {
    const url = new URL(googleLoginResultUrl(returnUrl, 'fixture-token', true));
    expect(url.search).toBe('?auth=login');
    expect(url.hash).toBe('#/login?from=home&token=fixture-token&isNew=true');
    expect(new URL(googleLoginResultUrl(admin, 'fixture-token', false)).hash)
      .toBe('#?token=fixture-token');
  });

  it('returns a random state, authenticates its initiating browser and consumes the cookie', () => {
    const { cookieName, cookieValue, attributes, nonce } = start();
    expect(nonce).toMatch(/^[\w-]{43}$/);
    expect(start().nonce).not.toBe(nonce);
    expect(attributes).toMatchObject({
      httpOnly: true, secure: true, sameSite: 'lax',
      path: '/backend-api/oauth2/redirect/google', maxAge: 300_000,
    });
    const sameBrowser = checkState(nonce, { [cookieName]: cookieValue });
    expect(sameBrowser.done).toHaveBeenCalledWith(null, 'fixture-verifier');
    expect(sameBrowser.req.googleOAuthReturnUrl).toBe(returnUrl);
    expect(sameBrowser.response.clearCookie).toHaveBeenCalledWith(cookieName,
      expect.objectContaining({ path: attributes.path, httpOnly: true }));
    expect(checkState(nonce).done).toHaveBeenCalledWith(null, false);
  });

  it('rejects a mismatched nonce, an altered cookie and an expired attempt', () => {
    const { cookieName, cookieValue, nonce } = start();
    const cookies = { [cookieName]: cookieValue };
    expect(checkState('another-nonce', cookies).done).toHaveBeenCalledWith(null, false);
    expect(checkState(nonce, { [cookieName]: cookieValue + 'x' }).done)
      .toHaveBeenCalledWith(null, false);
    const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 301_000);
    try {
      expect(checkState(nonce, cookies).done).toHaveBeenCalledWith(null, false);
    } finally {
      now.mockRestore();
    }
  });
});
