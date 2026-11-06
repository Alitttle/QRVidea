import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { PackageEntitlementService } from './package-entitlement.service';

@Injectable()
export class UserGlobalService {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly packageEntitlementService: PackageEntitlementService,
  ) {}

  public async deleteUserCache(userId: string): Promise<void> {
    const key = `user:${userId}`;
    const keyWithA = `a:${key}`;
    await this.redis.del(key);
    await this.redis.del(keyWithA);
  }

  isPcsGrayUser(): boolean {
    return true;
  }

  async isCuplayeFreePackageUser(userId: string): Promise<boolean> {
    return this.packageEntitlementService.isFreeTierUser(userId);
  }
}
