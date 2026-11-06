import { Injectable } from '@nestjs/common';
import {
  getEntitlementByPackagetypeId,
  PackagetypeEntitlementConfig,
} from './config/package-entitlements.config';
import { UserPackageService } from './user-package.service';

export type UserPackageEntitlements = PackagetypeEntitlementConfig & {
  userId: string;
  expirationTime: Date | null;
  /** 套餐已过期时业务上限降级为 1 */
  expired: boolean;
};

@Injectable()
export class PackageEntitlementService {
  constructor(private readonly userPackageService: UserPackageService) {}

  async getEntitlementsForUser(
    userId: string,
  ): Promise<UserPackageEntitlements> {
    const packagetypeId =
      await this.userPackageService.resolvePackagetypeIdForUser(userId);
    const traffic = await this.userPackageService.getAvailableTraffic(userId);
    const expirationTime = traffic?.expirationtime ?? null;
    const expired = !!expirationTime && expirationTime < new Date();

    const base = getEntitlementByPackagetypeId(packagetypeId);
    if (expired) {
      return {
        ...base,
        userId,
        expirationTime,
        expired: true,
        albumMaxNum: 1,
        videoColumnMaxNum: 1,
        videoEncryptEnabled: false,
      };
    }

    return {
      ...base,
      userId,
      expirationTime,
      expired: false,
    };
  }

  async getAlbumMaxNum(userId: string): Promise<number> {
    const ent = await this.getEntitlementsForUser(userId);
    return ent.albumMaxNum;
  }

  async getVideoColumnMaxNum(userId: string): Promise<number> {
    const ent = await this.getEntitlementsForUser(userId);
    return ent.videoColumnMaxNum;
  }

  async isVideoEncryptEnabled(userId: string): Promise<boolean> {
    const ent = await this.getEntitlementsForUser(userId);
    return ent.videoEncryptEnabled;
  }

  async isFreeTierUser(userId: string): Promise<boolean> {
    const ent = await this.getEntitlementsForUser(userId);
    return ent.isFreeTier;
  }
}
