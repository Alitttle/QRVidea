import { Injectable } from '@nestjs/common';

/**
 * 墨西哥账号 id 就是业务用户 id，不查询 Polyv union_user / cc_user。
 */
@Injectable()
export class CommonUserUtilsService {
  getCcUserId(userId: string): Promise<string | undefined> {
    const id = String(userId || '').trim();
    return Promise.resolve(id || undefined);
  }
}
