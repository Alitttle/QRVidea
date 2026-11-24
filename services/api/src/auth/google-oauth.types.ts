import { User } from '../user/entity/user.entity';
import type { Request } from 'express';

export type GoogleOauthSessionUser = {
  user: User;
  isNew: boolean;
};

export type GoogleOauthRequest = Request & {
  googleOAuthReturnUrl?: string;
  user?: GoogleOauthSessionUser;
};
