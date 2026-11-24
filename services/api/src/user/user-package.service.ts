import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { AvailableTraffic } from './entity/available-traffic.entity';
import { Packagetype } from './entity/packagetype.entity';
import { User } from './entity/user.entity';
import { PackagetypeService } from './packagetype.service';
import { addPackagetypeValidity } from './packagetype-validity';
import config from '../config';

export type UserPackageQuota = {
  userId: string;
  packagetypeId: number | null;
  packagetypeName: string | null;
  totalSpace: number;
  totalFlow: number;
  usedSpace: number;
  usedFlow: number;
  availableSpace: number;
  availableFlow: number;
  expirationTime: Date | null;
  expired: boolean;
};

@Injectable()
export class UserPackageService {
  constructor(
    @InjectRepository(AvailableTraffic, 'polyv')
    private readonly availableTrafficRepository: Repository<AvailableTraffic>,
    @InjectRepository(Packagetype, 'polyv')
    private readonly packagetypeRepository: Repository<Packagetype>,
    @InjectRepository(User, 'default')
    private readonly userRepository: Repository<User>,
    private readonly packagetypeService: PackagetypeService,
  ) {}

  /** 解析用户当前套餐 ID（以 cuplayer.user 为准）。 */
  async resolvePackagetypeIdForUser(userId: string): Promise<number> {
    const user = await this.userRepository.findOne({
      where: { userId },
      select: ['packagetypeId'],
    });
    if (user?.packagetypeId != null) {
      return Number(user.packagetypeId);
    }
    const fromQuota = await this.getPackagetypeForUser(userId);
    const packagetypeId = fromQuota?.id ?? this.getDefaultPackageId();
    if (user) {
      await this.userRepository.update({ userId }, { packagetypeId });
    }
    return packagetypeId;
  }

  getDefaultPackageId(): number {
    return config.defaultPackageId;
  }

  /**
   * 新用户注册时写入套餐配额（available_traffic）。
   */
  async provisionDefaultPackage(userId: string): Promise<AvailableTraffic> {
    const existing = await this.availableTrafficRepository.findOne({
      where: { userid: userId, del: 0 },
    });
    if (existing) {
      return existing;
    }

    const packagetype = await this.packagetypeService.getPackagetype(
      this.getDefaultPackageId(),
    );
    if (!packagetype) {
      throw new Error(
        `Default packagetype not found: ${this.getDefaultPackageId()}`,
      );
    }

    return this.applyPackagetypeToUser({
      userId,
      packagetype,
      amountCny: 0,
      extendFromExistingExpiry: false,
    });
  }

  /**
   * 购买/升级套餐后更新用户配额。
   */
  async applyPackagetypeToUser(options: {
    userId: string;
    packagetype: Packagetype;
    amountCny: number;
    extendFromExistingExpiry?: boolean;
    manager?: EntityManager;
  }): Promise<AvailableTraffic> {
    const {
      userId,
      packagetype,
      amountCny,
      extendFromExistingExpiry = true,
      manager,
    } = options;
    if (manager) {
      const ordersDb = manager.connection.options;
      const quotaDb = this.availableTrafficRepository.manager.connection.options;
      if (ordersDb.type !== 'mysql' || quotaDb.type !== 'mysql' ||
        ordersDb.replication || quotaDb.replication ||
        ordersDb.host !== quotaDb.host || (ordersDb.port ?? 3306) !== (quotaDb.port ?? 3306) ||
        ordersDb.socketPath !== quotaDb.socketPath) {
        throw new Error('Atomic billing fulfillment requires quota and order databases on the same MySQL server');
      }
    }
    const users = manager?.getRepository(User) ?? this.userRepository;
    const quotas = manager?.getRepository(AvailableTraffic) ?? this.availableTrafficRepository;
    const now = new Date();
    const existing = await quotas.findOne({
      where: { userid: userId, del: 0 },
    });

    const flow = packagetype.flow ?? 0;
    const space = packagetype.space ?? 0;
    const baseExpiry =
      extendFromExistingExpiry &&
      existing?.expirationtime &&
      existing.expirationtime > now
        ? existing.expirationtime
        : now;
    const expirationtime = addPackagetypeValidity(baseExpiry, packagetype);

    await users.update(
      { userId },
      { packagetypeId: packagetype.id },
    );

    if (existing) {
      await quotas.update(
        { id: existing.id },
        {
          flow,
          space,
          buyflow: flow,
          expirationtime,
          Payment: (existing.Payment ?? 0) + amountCny,
          lastrecharge: now,
          datetime: now,
        },
      );
      return (await quotas.findOne({
        where: { id: existing.id },
      }))!;
    }

    const row = quotas.create({
      userid: userId,
      flow,
      space,
      buyflow: flow,
      expirationtime,
      Payment: amountCny,
      consumption: 0,
      consumptionflow: 0,
      del: 0,
      lastrecharge: now,
    });
    return quotas.save(row);
  }

  async getAvailableTraffic(userId: string): Promise<AvailableTraffic | null> {
    return this.availableTrafficRepository.findOne({
      where: { userid: userId, del: 0 },
    });
  }

  async getPackagetypeForUser(userId: string): Promise<Packagetype | null> {
    const quota = await this.getAvailableTraffic(userId);
    if (!quota) {
      return null;
    }
    const flow = quota.flow ?? 0;
    const space = quota.space ?? 0;
    const candidates = await this.packagetypeRepository.find({
      where: { del: 0 },
    });
    return (
      candidates.find((p) => p.flow === flow && p.space === space) ??
      candidates.find((p) => p.id === this.getDefaultPackageId()) ??
      null
    );
  }

  buildQuotaView(options: {
    userId: string;
    availableTraffic: AvailableTraffic | null;
    usedSpace: number;
    usedFlow: number;
    packagetype?: Packagetype | null;
  }): UserPackageQuota {
    const { userId, availableTraffic, usedSpace, usedFlow, packagetype } =
      options;
    const totalSpace = availableTraffic?.space ?? 0;
    const totalFlow = availableTraffic?.flow ?? 0;
    const expirationTime = availableTraffic?.expirationtime ?? null;
    const expired = !!expirationTime && expirationTime < new Date();
    const availableSpace = Math.max(totalSpace - usedSpace, 0);
    const availableFlow = Math.max(totalFlow - usedFlow, 0);

    return {
      userId,
      packagetypeId: packagetype?.id ?? null,
      packagetypeName: packagetype?.name ?? null,
      totalSpace,
      totalFlow,
      usedSpace,
      usedFlow,
      availableSpace,
      availableFlow,
      expirationTime,
      expired,
    };
  }
}
