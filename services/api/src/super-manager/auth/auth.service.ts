import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import * as crypto from 'crypto';
import { SuperAdmin } from '../entities/super-admin.entity';
import {
  SuperAdminLoginDto,
  SuperAdminLoginResDto,
  SuperAdminTokenPayload,
} from './dto/auth.dto';
import { portResult, PortResultType } from '../../common/common';
import config from '../../config';
import { ONE_DAY } from 'src/common/utils';
import {
  SUPER_ADMIN_TOKEN_PREFIX,
  SUPER_ADMIN_TOKEN_MAP_PREFIX,
} from 'src/common/redisStaticVal';

@Injectable()
export class SuperAdminAuthService {
  constructor(
    @InjectRepository(SuperAdmin, 'default')
    private superAdminRepository: Repository<SuperAdmin>,
    private jwtService: JwtService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  /**
   * PBKDF2 密码加密
   */
  private getPbkdf2(password: string, salt: Buffer): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      crypto.pbkdf2(
        password,
        salt,
        310000,
        32,
        'sha256',
        function (err, hashedPassword) {
          if (err) {
            reject(err);
          } else {
            resolve(hashedPassword);
          }
        },
      );
    });
  }

  /**
   * 生成加盐密码
   */
  async saltPassword(password: string): Promise<{
    salt: Buffer;
    hashedPassword: Buffer;
  }> {
    const salt = crypto.randomBytes(16);
    const hashedPassword = await this.getPbkdf2(password, salt);
    return {
      salt,
      hashedPassword,
    };
  }

  /**
   * 验证密码
   */
  async verifyPassword(
    password: string,
    storedSalt: string,
    storedHash: string,
  ): Promise<boolean> {
    const salt = Buffer.from(storedSalt, 'hex');
    const hashedPassword = await this.getPbkdf2(password, salt);
    return hashedPassword.toString('hex') === storedHash;
  }

  /**
   * 生成超级管理员token
   */
  async getToken(options: {
    admin: { adminId: string; username: string };
    rememberMe?: boolean;
    expireTime?: number;
  }): Promise<{ accessToken: string }> {
    const { admin, rememberMe = false } = options;

    const payload: SuperAdminTokenPayload = {
      adminId: admin.adminId,
      username: admin.username,
      role: 'superAdmin',
      jwtType: 'superAdmin',
      isSuperAdmin: true,
    };

    const token = this.jwtService.sign(payload, {
      secret: config.jwtConfig.secret,
    });

    // 存储token到Redis
    await this.redis.set(
      `${SUPER_ADMIN_TOKEN_PREFIX}${token}`,
      JSON.stringify(payload),
      'EX',
      ONE_DAY,
    );

    // 设置token映射（用于单点登录，一个管理员只能有一个有效token）
    const adminTokenMapKey = `${SUPER_ADMIN_TOKEN_MAP_PREFIX}${admin.adminId}`;
    const oldToken = await this.redis.get(adminTokenMapKey);
    if (oldToken) {
      // 删除旧token
      await this.redis.del(`${SUPER_ADMIN_TOKEN_PREFIX}${oldToken}`);
    }
    await this.redis.set(adminTokenMapKey, token, 'EX', ONE_DAY);

    return { accessToken: token };
  }

  /**
   * 超级管理员登录
   */
  async login(
    loginDto: SuperAdminLoginDto,
  ): Promise<PortResultType<SuperAdminLoginResDto>> {
    const { username, password } = loginDto;

    // 查找管理员
    const admin = await this.superAdminRepository.findOne({
      where: { username },
    });

    if (!admin) {
      return portResult.fail('帐号或密码错误');
    }

    // 检查账号是否激活
    if (admin.isActive !== 1) {
      return portResult.fail('该帐号已被禁用');
    }

    // 验证密码
    const isPasswordValid = await this.verifyPassword(
      password,
      admin.salt,
      admin.password,
    );

    if (!isPasswordValid) {
      return portResult.fail('帐号或密码错误');
    }

    // 更新最后登录时间
    await this.superAdminRepository.update(admin.adminId, {
      lastLoginAt: new Date(),
    });

    // 生成token
    const tokenResult = await this.getToken({
      admin: {
        adminId: admin.adminId,
        username: admin.username,
      },
    });

    return portResult.success('登录成功', tokenResult);
  }

  /**
   * 验证token
   */
  async validateToken(token: string): Promise<SuperAdminTokenPayload | null> {
    const payloadStr = await this.redis.get(
      `${SUPER_ADMIN_TOKEN_PREFIX}${token}`,
    );
    if (!payloadStr) {
      return null;
    }

    try {
      const payload = JSON.parse(payloadStr) as SuperAdminTokenPayload;
      if (payload.jwtType === 'superAdmin' && payload.isSuperAdmin) {
        return payload;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * 刷新token过期时间
   */
  async refreshTokenExpire(token: string): Promise<void> {
    const key = `${SUPER_ADMIN_TOKEN_PREFIX}${token}`;
    await this.redis.expire(key, config.jwtConfig.expireTime);
  }

  /**
   * 登出
   */
  async logout(token: string): Promise<PortResultType<null>> {
    const payload = await this.validateToken(token);
    if (payload) {
      await this.redis.del(`${SUPER_ADMIN_TOKEN_PREFIX}${token}`);
      await this.redis.del(`${SUPER_ADMIN_TOKEN_MAP_PREFIX}${payload.adminId}`);
    }
    return portResult.success('登出成功');
  }

  /**
   * 创建超级管理员（内部使用）
   */
  async createSuperAdmin(
    username: string,
    password: string,
    nickname?: string,
  ): Promise<SuperAdmin> {
    const { salt, hashedPassword } = await this.saltPassword(password);

    const admin = this.superAdminRepository.create({
      username,
      password: hashedPassword.toString('hex'),
      salt: salt.toString('hex'),
      nickname: nickname || username,
      isActive: 1,
    });

    return this.superAdminRepository.save(admin);
  }
}
