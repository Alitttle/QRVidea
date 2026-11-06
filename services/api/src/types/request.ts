import express from 'express';
import { Viewer } from '../viewer/entity/viewer.entity';

export interface UserForToken {
  userid: string;
  /** Polyv 点播账号 id。Mexico 注册用户与 userid 相同。 */
  ccUserId: string;
  username: string;
  email: string;
  name: string;
  isAdministrator: boolean;
  webDomain: string;
  jwtType: string;
  isTrial?: boolean;
  trialExpiresAt?: string;
  grade?: string;
  childuserid?: string;
  childEmail?: string;
  childusername?: string;
  userlevel?: string;
  permissions_new?: string;
  id?: string;
}

export interface RequestWithUser extends express.Request {
  user: UserForToken;
  token: string;
}

export interface ViewerForToken extends Omit<express.Request, 'user'> {
  user: Viewer;
  token: string;
}
