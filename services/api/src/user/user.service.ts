import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entity/user.entity';
import { AvailableTraffic } from './entity/available-traffic.entity';
import { outputLogger } from '../common/initLogger';
import { SessionType } from '../common/type';
import {
  UserInfoVO,
  UpdateProfileDto,
  ChangeUserPasswordDto,
  SetPasswordDto,
} from './dto/user.dto';
import apollo from '../config/runtime-settings';
import { portResult } from '../common/common';
import { getLittleSHA1, getMD5String } from '../common/utils';
import { InjectRedis } from '@nestjs-modules/ioredis';
import type Redis from 'ioredis';
import { CcUserChildren } from './entity/cc-user-children.entity';
import { PackageEntitlementService } from './package-entitlement.service';
import { isChildRestrictedToOwnVideos } from '../user-children/child-login-acl';
// 账号类型枚举
export enum AccountType {
  NORMAL = 'normal', // 普通账号
  GROUP1 = 'group_v1', // 集团账号1.0主账号
  GROUP2 = 'group_v2', // 集团账号2.0主账号
  GROUP1_SUB = 'group_v1_sub', // 集团账号1.0分账号
  GROUP2_SUB = 'group_v2_sub', // 集团账号2.0分账号
}

type UpdatableUserFields = {
  password?: string;
  email?: string;
  company?: string;
  name?: string;
  status?: string;
  note?: string;
  lastModified?: Date;
};

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User, 'default')
    private userRepository: Repository<User>,

    @InjectRepository(AvailableTraffic, 'polyv')
    private availableTrafficRepository: Repository<AvailableTraffic>,

    @InjectRedis() private readonly redis: Redis,

    @InjectRepository(CcUserChildren, 'polyv')
    private ccUserChildrenRepository: Repository<CcUserChildren>,

    private readonly packageEntitlementService: PackageEntitlementService,
  ) {}

  async getTelephoneCount(mobile: string): Promise<number> {
    return this.userRepository.count({
      where: {
        telephone: mobile,
      },
    });
  }

  async createUser(user: User) {
    return this.userRepository.save(user);
  }

  async userExist(userId: string): Promise<boolean> {
    return this.userRepository.exists({ where: { userId } });
  }

  /**
   * 管理端 token 中的 userid 与 cuplayer.user 对齐（优先按登录邮箱查库）。
   */
  async resolveManageUserId(session: {
    userid: string;
    email?: string;
  }): Promise<string> {
    const email = session.email?.trim();
    if (email) {
      const byEmail = await this.findUserByEmail(email);
      if (byEmail?.userId) {
        return byEmail.userId;
      }
    }
    if (await this.userExist(session.userid)) {
      return session.userid;
    }
    throw new NotFoundException('User not found');
  }

  async findUserByEmailForFront(
    email: string,
  ): Promise<(User & { isHasPassword: boolean }) | null> {
    const user = await this.userRepository.findOne({
      select: {
        email: true,
        name: true,
        qq: true,
        telephone: true,
        company: true,
        business: true,
        teamScale: true,
        userId: true,
        status: true,
        webDomain: true,
        domainStatus: true,
        note: true,
        lastLoginTime: true,
        createdTime: true,
        lastModified: true,
        password: true,
      },
      where: { email },
    });
    if (!user) {
      return null;
    }
    const result = { ...user } as User & { isHasPassword: boolean };
    if (result.password) {
      delete result.password;
      result.isHasPassword = true;
    } else {
      result.isHasPassword = false;
    }
    return result;
  }

  async findUserByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email },
    });
  }

  async findChildByEmail(email: string): Promise<CcUserChildren | null> {
    if (!email) {
      return null;
    }
    return this.ccUserChildrenRepository.findOne({
      where: { childemail: email },
    });
  }

  async updateUserLoginTime(userId: string): Promise<void> {
    await this.userRepository.update(
      { userId },
      {
        lastLoginTime: new Date(),
        lastModified: new Date(),
      },
    );
  }

  getByOpenId(
    openId: string,
  ): Promise<{ userId: string; telephone?: string } | null> {
    return this.userRepository.findOne({
      select: {
        userId: true,
        telephone: true,
      },
      where: { openId },
    });
  }

  async updateUserOpenId(userId: string, openId: string): Promise<void> {
    await this.userRepository.update(
      { userId },
      {
        openId,
        lastModified: new Date(),
      },
    );
  }

  getUsersByPhone(phoneNumber: string): Promise<User[]> {
    return this.userRepository.find({
      where: { telephone: phoneNumber },
    });
  }

  selectUserByUserId(userId: string) {
    return this.userRepository.findOne({
      where: { userId },
    });
  }

  async resetPassword(userId: string, password: string) {
    const result = await this.userRepository.update(
      { userId },
      { password, lastModified: new Date() },
    );
    return result.affected !== undefined && result.affected > 0;
  }

  /** 新项目用户均在 cuplayer.user 注册 */
  async isCuplayerRegisterUser(email: string): Promise<boolean> {
    const user = await this.findUserByEmail(email);
    return !!user;
  }

  async getUserForApi(session: SessionType) {
    const user = await this.findUserByEmail(session.email);

    const vo = new UserInfoVO();
    Object.assign(vo, user);

    if (apollo.isDefaultEmail(session.userid, session.email)) {
      vo.email = null;
    }

    vo.job = undefined;
    vo.cuplayerRegisterUser = true;
    vo.accountType = this.getAccountType(session.userid) || null;

    return vo;
  }

  async getUserById(userId: string): Promise<User | null> {
    return await this.userRepository.findOne({ where: { userId } });
  }

  /** userId 即业务侧 vod userid */
  async findUserByVodUserId(
    vodUserId: string,
    cuplayerUserId?: string,
  ): Promise<User | null> {
    if (cuplayerUserId) {
      return await this.getUserById(cuplayerUserId);
    }
    return await this.getUserById(vodUserId);
  }

  async getServiceExpirationTime(userId: string): Promise<Date | null> {
    const traffic = await this.availableTrafficRepository.findOne({
      where: { userid: userId },
    });
    return traffic?.expirationtime ?? null;
  }

  async getMaxAlbumNumByUserId(userId: string): Promise<number> {
    return this.packageEntitlementService.getAlbumMaxNum(userId);
  }

  async updateProfile(userid: string, body: UpdateProfileDto, email?: string) {
    try {
      const { contactName } = body;
      const emailKey = email?.trim();
      const user =
        (emailKey ? await this.findUserByEmail(emailKey) : null) ||
        (await this.userRepository.findOne({
          where: { userId: userid },
        }));

      if (!user) {
        return portResult.fail('用户不存在');
      }

      const orgName = body.orgName ?? user.company ?? '';
      const contactPhone = body.contactPhone ?? user.telephone ?? '';
      const industry = body.industry ?? user.business ?? '';
      const scale = body.scale ?? user.teamScale ?? '';
      const website = body.website ?? user.webDomain ?? '';

      // 只写墨西哥本地 user 表
      const result = await this.userRepository.update(
        { userId: user.userId },
        {
          name: contactName,
          telephone: contactPhone,
          company: orgName,
          business: industry,
          teamScale: scale,
          webDomain: website,
          lastModified: new Date(),
        },
      );

      if (!result.affected) {
        outputLogger.error(
          `用户资料更新未写入: jwtUserid=${userid}, dbUserId=${user.userId}, email=${emailKey ?? ''}`,
        );
        return portResult.fail('修改失败');
      }

      outputLogger.info(
        `用户资料更新: userid=${user.userId}, website=${website}, orgName=${orgName}, contactName=${contactName}, contactPhone=${contactPhone}, industry=${industry}, scale=${scale}`,
      );

      await this.deleteUserCache(user.userId);
      if (userid !== user.userId) {
        await this.deleteUserCache(userid);
      }

      outputLogger.info(`用户资料更新成功: userid=${user.userId}`);
      return portResult.success('修改成功');
    } catch (error) {
      outputLogger.error(`修改用户资料失败: userid=${userid}`, error);
      return portResult.fail('修改失败');
    }
  }

  async changePassword(
    userid: string,
    email: string,
    body: ChangeUserPasswordDto,
  ) {
    try {
      const { oldpassword, password, confirmPassword } = body;

      if (!oldpassword) {
        return portResult.fail('旧密码不能为空');
      }
      if (!password) {
        return portResult.fail('新密码不能为空');
      }
      if (!confirmPassword) {
        return portResult.fail('确认密码不能为空');
      }
      if (password !== confirmPassword) {
        return portResult.fail('两次输入的密码不一致');
      }

      const pwdRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,16}$/;
      if (!pwdRegex.test(password)) {
        return portResult.fail('密码需为8~16位且包含数字与字母');
      }

      const user = await this.userRepository.findOne({
        where: { userId: userid },
        select: { userId: true, email: true, password: true },
      });
      if (!user) {
        return portResult.fail('用户不存在');
      }

      const oldPasswordHash = getLittleSHA1(oldpassword);
      if (!user.password || user.password !== oldPasswordHash) {
        return portResult.fail('旧密码错误');
      }

      const newPasswordHash = getLittleSHA1(password);
      const now = new Date();

      await this.userRepository.update(
        { userId: userid },
        {
          password: newPasswordHash,
          lastModified: now,
        },
      );

      await this.deleteUserCache(userid);

      outputLogger.info(`用户密码修改成功: userid=${userid}, email=${email}`);
      return portResult.success('密码修改成功');
    } catch (error) {
      outputLogger.error(`修改密码失败: userid=${userid}`, error);
      return portResult.fail('密码修改失败');
    }
  }

  public async deleteUserCache(userId: string): Promise<void> {
    const key = `user:${userId}`;
    const keyWithA = `a:${key}`;
    await this.redis.del(key);
    await this.redis.del(keyWithA);
  }

  async getCcUserChildrenById(
    childuserId: string,
  ): Promise<CcUserChildren | null> {
    return this.ccUserChildrenRepository.findOne({
      where: { childuserid: childuserId },
    });
  }

  /** 点播对齐：子账号配置了「仅自己上传」时只看 field1=childuserid 的视频 */
  async isChildUserOnly(childUserid?: string | null): Promise<boolean> {
    if (!childUserid) {
      return false;
    }
    const child = await this.getCcUserChildrenById(childUserid);
    return isChildRestrictedToOwnVideos(child?.viewAllVideosEnabled);
  }

  /**
   * 是否是酷播免费版用户
   * 对应Java中的isCuplayeFreePackageUser方法
   */
  async isCuplayeFreePackageUser(userId: string): Promise<boolean> {
    return this.packageEntitlementService.isFreeTierUser(userId);
  }

  async updateUser(userId: string, user: UpdatableUserFields) {
    if (Object.keys(user).length === 0) {
      return;
    }
    await this.userRepository.update({ userId }, user);
  }

  async setPasswordNull(userId: string) {
    await this.updateUser(userId, {
      password: '',
    });
  }

  async setPassword(userId: string, body: SetPasswordDto) {
    const { password, confirmPassword } = body;

    if (password !== confirmPassword) {
      return portResult.fail('两次输入密码不一致');
    }

    const pwdRegex = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,16}$/;
    if (!pwdRegex.test(password)) {
      return portResult.fail('密码需为8~16位且包含数字与字母');
    }

    const user = await this.userRepository.findOne({
      where: { userId },
      select: {
        password: true,
      },
    });

    if (!user) {
      return portResult.fail('用户不存在');
    }

    if (user.password) {
      return portResult.fail('该用户已设置密码，不允许重复设置');
    }

    const hash = getLittleSHA1(password);
    await this.updateUser(userId, {
      password: hash,
    });

    return portResult.success('密码设置成功');
  }

  getAccountType(userId: string): AccountType | null {
    if (!userId) {
      return null;
    }
    return AccountType.NORMAL;
  }

  private calculateSign(
    params: Map<string, string>,
    secretKey: string,
  ): string {
    const sortedKeys = Array.from(params.keys()).sort();
    let concatStr = '';
    for (const key of sortedKeys) {
      const value = params.get(key);
      if (value !== undefined) {
        concatStr += key + value;
      }
    }

    const plain = secretKey + concatStr + secretKey;

    return getMD5String(plain).toUpperCase();
  }
}
