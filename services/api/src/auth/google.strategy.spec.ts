import { UnauthorizedException } from '@nestjs/common';
import { createHash } from 'crypto';
import type { Request } from 'express';
import config from '../config';
import type { AuthService } from './auth.service';
import { GoogleStrategy } from './google.strategy';

describe('GoogleStrategy with a mock Google provider', () => {
  const admin = 'https://videa.example.test/app/';
  const callback = 'https://videa.example.test/backend-api/oauth2/redirect/google';
  const originalConfig = { ...config.googleConfig };
  const originalAdmin = process.env.ADMIN_URL;

  beforeEach(() => {
    Object.assign(config.googleConfig, {
      clientId: 'fixture-client', clientSecret: 'fixture-secret', redirectUri: callback,
    });
    process.env.ADMIN_URL = admin;
  });
  afterEach(() => {
    Object.assign(config.googleConfig, originalConfig);
    if (originalAdmin === undefined) delete process.env.ADMIN_URL;
    else process.env.ADMIN_URL = originalAdmin;
  });

  function google() {
    const user = { user: { userId: 'merchant' }, isNew: false };
    const googleSignin = jest.fn().mockResolvedValue(user);
    const strategy = new GoogleStrategy({ googleSignin } as unknown as AuthService);
    const passport = Object.assign(strategy, {
      redirect: jest.fn(), fail: jest.fn(), error: jest.fn(), success: jest.fn(),
    });
    return { passport, googleSignin, user };
  }

  it('round trips a same-browser authorization with the PKCE verifier', async () => {
    const { passport, googleSignin, user } = google();
    const endpoint = passport as unknown as { _oauth2: { getOAuthAccessToken: jest.Mock } };
    endpoint._oauth2.getOAuthAccessToken = jest.fn((_code, _opts, done) => {
      done(null, 'fixture-access', undefined, {});
    });
    Object.assign(passport, {
      userProfile: (_token: string, done: (error: null, profile: object) => void) => {
        done(null, { id: 'stable-id', email: 'merchant@example.test', email_verified: true });
      },
    });
    const res = { cookie: jest.fn(), set: jest.fn(), clearCookie: jest.fn() };
    const redirectUrl = `${admin}#/login?returnTo=videos`;
    passport.authenticate({ res, query: { redirectUrl } } as unknown as Request);
    const [name, value] = res.cookie.mock.calls[0];
    const authorize = new URL(passport.redirect.mock.calls[0][0]);
    expect(authorize.origin).toBe('https://accounts.google.com');
    expect(authorize.searchParams.get('redirect_uri')).toBe(callback);
    expect(authorize.searchParams.get('code_challenge_method')).toBe('S256');
    const query = { state: authorize.searchParams.get('state'), code: 'fixture-code' };

    passport.authenticate({ res, query, cookies: {} } as unknown as Request);
    expect(passport.fail).toHaveBeenCalledWith(undefined, 403);
    expect(endpoint._oauth2.getOAuthAccessToken).not.toHaveBeenCalled();

    const returningBrowser = { res, query, cookies: { [name]: value }, headers: {}, socket: {} };
    passport.authenticate(returningBrowser as unknown as Request);
    await new Promise<void>((resolve) => setImmediate(resolve));
    const [, tokenRequest] = endpoint._oauth2.getOAuthAccessToken.mock.calls[0];
    expect(createHash('sha256').update(tokenRequest.code_verifier).digest('base64url'))
      .toBe(authorize.searchParams.get('code_challenge'));
    expect(returningBrowser).toHaveProperty('googleOAuthReturnUrl', redirectUrl);
    expect(googleSignin).toHaveBeenCalledWith(expect.objectContaining({ googleSub: 'stable-id' }));
    expect(passport.success).toHaveBeenCalledWith(user, {});
    expect(passport.error).not.toHaveBeenCalled();
  });

  it('rejects unverified and unspecified email verification before account login', async () => {
    const { passport, googleSignin } = google();
    for (const email_verified of [undefined, false]) {
      await expect(passport.validate({} as Request, '', '', {}, {
        id: 'stable-id', email: 'merchant@example.test', email_verified,
      })).rejects.toBeInstanceOf(UnauthorizedException);
    }
    expect(googleSignin).not.toHaveBeenCalled();
  });
});
