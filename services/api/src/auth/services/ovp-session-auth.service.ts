import { Injectable } from '@nestjs/common';
import { initVodRedis } from '../../common/initRedis';
import { UserService } from '../../user/user.service';
import { UserForToken } from '../../types/request';
import {
  parseSpringSessionAttributes,
  hgetallReplyToHash,
} from '../utils/spring-session.util';

@Injectable()
export class OvpSessionAuthService {
  constructor(private readonly userService: UserService) {}

  async resolveUserFromSessionId(
    sessionId: string,
  ): Promise<UserForToken | null> {
    const vodRedis = await initVodRedis();
    const reply = (await vodRedis.callBuffer(
      'HGETALL',
      `spring:session:sessions:${sessionId}`,
    )) as Buffer[];
    const raw = hgetallReplyToHash(reply);
    if (!raw || Object.keys(raw).length === 0) {
      return null;
    }

    const attrs = parseSpringSessionAttributes(raw);
    if (!attrs.userid || !attrs.email) {
      return null;
    }

    const user = await this.userService.getUserById(attrs.userid);
    if (!user) {
      return null;
    }

    return {
      userid: user.userId,
      ccUserId: user.userId,
      email: attrs.email,
      name: attrs.name || '',
      username: attrs.name || '',
      isAdministrator: attrs.isAdministrator === true,
      webDomain: attrs.webDomain || '',
      jwtType: 'ovp-session',
    };
  }
}
