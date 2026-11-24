import { BadRequestException } from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import type { CookieOptions } from 'express';
import type { GoogleOauthRequest } from './google-oauth.types';

const COOKIE_NAME = 'qrvidea_google_oauth';
const MAX_AGE_MS = 5 * 60_000;

type BrowserState = {
  nonce: string;
  verifier: string;
  returnUrl: string;
  expiresAt: number;
};

export function resolveGoogleReturnUrl(input: unknown, adminUrl: string): string {
  try {
    if (typeof input !== 'string' || input.length > 1024) throw new Error();
    const admin = new URL(adminUrl);
    const target = new URL(input);
    const normalize = (path: string) => path.replace(/\/$/, '');
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(admin.hostname);
    if (
      (admin.protocol !== 'https:' && !(loopback && admin.protocol === 'http:')) ||
      target.origin !== admin.origin ||
      normalize(target.pathname) !== normalize(admin.pathname) ||
      target.username || target.password
    ) {
      throw new Error();
    }
    target.searchParams.delete('token');
    target.searchParams.delete('isNew');
    const [route, query] = splitHash(target);
    query.delete('token');
    query.delete('isNew');
    writeHash(target, route, query);
    return target.toString();
  } catch {
    throw new BadRequestException('Invalid Google sign-in return address');
  }
}

function splitHash(url: URL): [string, URLSearchParams] {
  const hash = url.hash.slice(1);
  const index = hash.indexOf('?');
  return index < 0
    ? [hash, new URLSearchParams()]
    : [hash.slice(0, index), new URLSearchParams(hash.slice(index + 1))];
}

function writeHash(url: URL, route: string, query: URLSearchParams) {
  url.hash = query.size ? `${route}?${query.toString()}` : route;
}

export function googleLoginResultUrl(returnUrl: string, token: string, isNew: boolean): string {
  const target = new URL(returnUrl);
  const [route, query] = splitHash(target);
  query.set('token', token);
  if (isNew) query.set('isNew', 'true');
  writeHash(target, route, query);
  return target.toString();
}

export function createGoogleOAuthStateStore(secret: string, callbackUrl: string, adminUrl: string) {
  const cookie = (): CookieOptions => {
    const callback = new URL(callbackUrl);
    return {
      httpOnly: true,
      secure: callback.protocol === 'https:',
      sameSite: 'lax',
      path: callback.pathname,
    };
  };
  const sign = (payload: string) => createHmac('sha256', secret)
    .update('qrvidea/google-oauth/v1.').update(payload).digest();

  return {
    // Passport selects the PKCE signature by function arity.
    store(req: GoogleOauthRequest, verifier: string, _state: unknown, _meta: unknown,
      done: (error: null, nonce: string) => void) {
      const returnUrl = resolveGoogleReturnUrl(req.query.redirectUrl, adminUrl);
      const nonce = randomBytes(32).toString('base64url');
      const state: BrowserState = { nonce, verifier, returnUrl, expiresAt: Date.now() + MAX_AGE_MS };
      const payload = Buffer.from(JSON.stringify(state)).toString('base64url');
      req.res!.set('Cache-Control', 'no-store');
      req.res!.cookie(COOKIE_NAME, `${payload}.${sign(payload).toString('base64url')}`, {
        ...cookie(), maxAge: MAX_AGE_MS,
      });
      done(null, nonce);
    },
    verify(req: GoogleOauthRequest, provided: unknown, done: (error: null, verifier: false | string) => void) {
      const raw: unknown = req.cookies?.[COOKIE_NAME];
      if (typeof raw !== 'string' || typeof provided !== 'string' || raw.length > 4096) {
        return done(null, false);
      }
      const [payload, signature, extra] = raw.split('.');
      if (!payload || !signature || extra !== undefined || !/^[\w-]{43}$/.test(signature) ||
          !timingSafeEqual(sign(payload), Buffer.from(signature, 'base64url'))) {
        return done(null, false);
      }
      let state: BrowserState;
      try {
        state = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as BrowserState;
      } catch {
        return done(null, false);
      }
      if (state.nonce !== provided || Date.now() >= state.expiresAt || !state.verifier) return done(null, false);

      req.googleOAuthReturnUrl = resolveGoogleReturnUrl(state.returnUrl, adminUrl);
      req.res!.clearCookie(COOKIE_NAME, cookie());
      done(null, state.verifier);
    },
  };
}
