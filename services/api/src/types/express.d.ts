import type { UserForToken } from './request';

declare global {
  namespace Express {
    interface Request {
      user?: UserForToken;
      token?: string;
    }
  }
}

export {};
