import { Strategy, StrategyOptionsWithRequest } from 'passport-google-oauth2';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import config, { env } from '../config';
import { Request } from 'express';
import type { Agent } from 'http';
import { GoogleOauthSessionUser } from './google-oauth.types';
import { createLocalHttpsProxyAgent } from './google-oauth-proxy';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(private readonly authService: AuthService) {
    super({
      clientID: config.googleConfig.clientId,
      clientSecret: config.googleConfig.clientSecret,
      callbackURL: config.googleConfig.redirectUri,
      passReqToCallback: true,
      scope: ['profile', 'email'],
      store: {
        store: function (req: Request, cb: (err: null, data: string) => void) {
          cb(null, JSON.stringify(req.query));
        },
        verify: function (
          _req: Request,
          _providedState: unknown,
          cb: (err: null, data: boolean) => void,
        ) {
          cb(null, true);
        },
      },
    } as StrategyOptionsWithRequest);

    if (env === 'local' && config.HTTPS_PROXY) {
      const oauthStrategy = this as unknown as {
        _oauth2: { setAgent: (a: Agent) => void };
      };
      void createLocalHttpsProxyAgent().then((agent) => {
        if (agent) {
          oauthStrategy._oauth2.setAgent(agent);
        }
      });
    }

    const self = this as unknown as {
      _verify: (...args: unknown[]) => unknown;
    };
    const verify = self._verify;
    self._verify = (
      arg1: unknown,
      arg2: unknown,
      arg3: unknown,
      arg4: unknown,
      arg5: unknown,
      arg6: unknown,
    ) => verify(arg1, arg2, arg3, arg4, arg5, arg6);
  }

  async validate(
    req: Request,
    _accessToken: string,
    _refreshToken: string,
    _params: { expires_in?: number },
    profile: {
      displayName?: string;
      emails?: { value: string }[];
      id?: string;
      email?: string;
      given_name?: string;
      name?: string;
    },
  ): Promise<GoogleOauthSessionUser> {
    if (!profile.id) {
      throw new UnauthorizedException('Google profile id missing');
    }

    const email =
      profile.email?.trim() || profile.emails?.[0]?.value?.trim() || '';
    const username =
      profile.displayName || profile.given_name || profile.name || '';

    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      '';
    const referer = (req.headers.referer as string) || '';
    const ua = (req.headers['user-agent'] as string) || '';

    return this.authService.googleSignin({
      username,
      email,
      googleSub: profile.id,
      req,
      ip,
      referer,
      ua,
    });
  }
}
