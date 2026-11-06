import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CcUserChildren } from '../user/entity/cc-user-children.entity';
import { User } from '../user/entity/user.entity';
import { UserPackageService } from '../user/user-package.service';
import { ChildApplication } from './entities/application.entity';
import { ChildrenAreaAccess } from './entities/children-area-access.entity';
import { portResult, PortResultType } from '../common/common';
import { getLittleSHA1, getRandStr, getUUID } from '../common/utils';
import { ChildUserLevel } from '../common/type';
import { UserForToken } from '../types/request';
import { assertMainAccountForSubAccountAdmin } from './sub-account-feature-acl';
import { getSubAccountMaxByPackageTypeId } from './constants/sub-account-quota';
import {
  CreateUserChildrenDto,
  ListUserChildrenQueryDto,
  UpdateAccessDto,
  UpdateUserChildrenDto,
} from './dto/user-children.dto';

const APP_PERMISSIONS = new Set(['player', 'read', 'upload', 'manage']);

function asChildUserLevel(value: number): ChildUserLevel {
  return value;
}

@Injectable()
export class UserChildrenService {
  private readonly logger = new Logger(UserChildrenService.name);

  constructor(
    @InjectRepository(CcUserChildren, 'polyv')
    private readonly childrenRepo: Repository<CcUserChildren>,
    @InjectRepository(User, 'default')
    private readonly userRepository: Repository<User>,
    @InjectRepository(ChildApplication, 'polyv')
    private readonly applicationRepo: Repository<ChildApplication>,
    @InjectRepository(ChildrenAreaAccess, 'polyv')
    private readonly areaAccessRepo: Repository<ChildrenAreaAccess>,
    private readonly userPackageService: UserPackageService,
  ) {}

  private denyIfChild(user: UserForToken): string | null {
    return assertMainAccountForSubAccountAdmin(user);
  }

  private toPublic(child: CcUserChildren) {
    const { password: _pw, ...rest } = child;
    return rest;
  }

  async getQuota(
    user: UserForToken,
  ): Promise<PortResultType<{ used: number; max: number }>> {
    const denied = this.denyIfChild(user);
    if (denied) return portResult.fail(denied);

    const used = await this.childrenRepo.count({
      where: { userid: user.ccUserId },
    });
    const packagetypeid =
      await this.userPackageService.resolvePackagetypeIdForUser(user.ccUserId);
    const max = getSubAccountMaxByPackageTypeId(packagetypeid);
    const knownIds = [49, 117, 123, 124, 125, 118];
    if (packagetypeid == null || !knownIds.includes(packagetypeid)) {
      this.logger.warn(
        `sub-account quota fallback=30 for packagetypeid=${packagetypeid} user=${user.ccUserId}`,
      );
    }
    return portResult.success('', { used, max });
  }

  async list(
    user: UserForToken,
    query: ListUserChildrenQueryDto,
  ): Promise<
    PortResultType<{
      list: ReturnType<UserChildrenService['toPublic']>[];
      total: number;
      page: number;
      pageSize: number;
      used: number;
      max: number;
    }>
  > {
    const denied = this.denyIfChild(user);
    if (denied) {
      return portResult.fail(denied);
    }

    const page = Math.max(1, query.page || 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize || 10));
    const keyword = (query.keyword || '').trim();

    const qb = this.childrenRepo
      .createQueryBuilder('c')
      .where('c.userid = :userid', { userid: user.ccUserId });

    if (keyword) {
      qb.andWhere('(c.childemail LIKE :kw OR c.childusername LIKE :kw)', {
        kw: `%${keyword}%`,
      });
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy('c.createdTime', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getMany();

    const quota = await this.getQuota(user);
    const used = quota.data?.used ?? total;
    const max = quota.data?.max ?? 30;

    return portResult.success('', {
      list: rows.map((r) => this.toPublic(r)),
      total,
      page,
      pageSize,
      used,
      max,
    });
  }

  async checkEmail(
    user: UserForToken,
    email: string,
  ): Promise<PortResultType<{ available: boolean }>> {
    const denied = this.denyIfChild(user);
    if (denied) {
      return portResult.fail(denied);
    }
    const main = await this.userRepository.findOne({ where: { email } });
    if (main) {
      return portResult.success('', { available: false });
    }
    const child = await this.childrenRepo.findOne({
      where: { childemail: email },
    });
    return portResult.success('', { available: !child });
  }

  async getOne(
    user: UserForToken,
    childUserId: string,
  ): Promise<PortResultType<Record<string, unknown>>> {
    const denied = this.denyIfChild(user);
    if (denied) {
      return portResult.fail(denied);
    }

    const child = await this.childrenRepo.findOne({
      where: { childuserid: childUserId, userid: user.ccUserId },
    });
    if (!child) {
      return portResult.fail('子账号不存在');
    }
    const app = await this.getOrDefaultApplication(childUserId);
    return portResult.success('', {
      ...this.toPublic(child),
      downloadSourceFileCataIds: app?.allowDownloadCatalog ?? null,
      application: app
        ? {
            appId: app.appId,
            type: app.type,
            denyCatalog: app.denyCatalog,
            allowCatalog: app.allowCatalog,
            permissions: app.permissions,
            enabled: app.enabled,
            allowDownloadCatalog: app.allowDownloadCatalog,
          }
        : null,
    });
  }

  async create(
    user: UserForToken,
    dto: CreateUserChildrenDto,
  ): Promise<PortResultType<{ childuserid: string; appId: string }>> {
    const denied = this.denyIfChild(user);
    if (denied) return portResult.fail(denied);

    const validationError = this.validateCreateDto(dto);
    if (validationError) {
      return portResult.fail(validationError);
    }

    const emailCheck = await this.checkEmail(user, dto.email);
    if (!emailCheck.data?.available) {
      return portResult.fail('邮箱已被使用');
    }

    const quota = await this.getQuota(user);
    if ((quota.data?.used ?? 0) >= (quota.data?.max ?? 0)) {
      return portResult.fail(`子账号数量已达上限（${quota.data?.max ?? 0}）`);
    }

    const account = await this.userRepository.findOne({
      where: { userId: user.ccUserId },
    });
    if (!account) {
      return portResult.fail('主账号不存在');
    }

    const childuserid = getRandStr(12);
    const appId = getRandStr(10);
    const secretKey = getUUID(32);
    const now = new Date();

    const child = this.childrenRepo.create({
      childuserid,
      childusername: dto.childusername,
      userid: user.ccUserId,
      childPhone: dto.childPhone || null,
      childemail: dto.email,
      password: getLittleSHA1(dto.password),
      userlevel: dto.userlevel,
      expiredate: dto.expiredate,
      userEmail: account.email || user.email,
      viewAllVideosEnabled: dto.viewAllVideosEnabled || 'Y',
      cataid:
        asChildUserLevel(dto.userlevel) === ChildUserLevel.CLASSFIER ||
        asChildUserLevel(dto.userlevel) === ChildUserLevel.MAINTAINER
          ? (dto.cataid ?? null)
          : 1,
      updatePasswdEnabled: dto.updatePasswdEnabled || 'N',
      alertNotificationEnabled: dto.alertNotificationEnabled || 'N',
      createdTime: now,
      appId,
      secretKey,
      downloadSourceFileEnabled: dto.downloadSourceFileEnabled || 'N',
    });

    await this.childrenRepo.save(child);

    await this.areaAccessRepo.save(
      this.areaAccessRepo.create({
        childuserid,
        userid: user.ccUserId,
        type: 0,
        createdTime: now,
        lastModified: now,
      }),
    );

    await this.getOrDefaultApplication(
      childuserid,
      dto.downloadSourceFileEnabled === 'Y'
        ? dto.downloadSourceFileCataIds
        : null,
    );

    return portResult.success('添加成功', {
      childuserid,
      appId,
    });
  }

  async update(
    user: UserForToken,
    childUserId: string,
    dto: UpdateUserChildrenDto,
  ): Promise<PortResultType<null>> {
    const denied = this.denyIfChild(user);
    if (denied) return portResult.fail(denied);

    const validationError = this.validateUpdateDto(dto);
    if (validationError) {
      return portResult.fail(validationError);
    }

    const child = await this.childrenRepo.findOne({
      where: { childuserid: childUserId, userid: user.ccUserId },
    });
    if (!child) {
      return portResult.fail('子账号不存在');
    }

    if (dto.password) {
      child.password = getLittleSHA1(dto.password);
    }
    child.childusername = dto.childusername;
    child.userlevel = dto.userlevel;
    child.expiredate = dto.expiredate;
    child.viewAllVideosEnabled = dto.viewAllVideosEnabled || 'Y';
    child.updatePasswdEnabled = dto.updatePasswdEnabled || 'N';
    child.childPhone = dto.childPhone || null;
    child.alertNotificationEnabled = dto.alertNotificationEnabled || 'N';
    child.downloadSourceFileEnabled = dto.downloadSourceFileEnabled || 'N';
    child.cataid =
      asChildUserLevel(dto.userlevel) === ChildUserLevel.CLASSFIER ||
      asChildUserLevel(dto.userlevel) === ChildUserLevel.MAINTAINER
        ? (dto.cataid ?? null)
        : 1;

    await this.childrenRepo.save(child);

    if (
      dto.downloadSourceFileEnabled === 'Y' &&
      dto.downloadSourceFileCataIds
    ) {
      const app = await this.getOrDefaultApplication(childUserId);
      if (app) {
        app.allowDownloadCatalog = dto.downloadSourceFileCataIds;
        app.lastModified = new Date();
        await this.applicationRepo.save(app);
      }
    }

    return portResult.success('修改成功');
  }

  async delete(
    user: UserForToken,
    childUserId: string,
  ): Promise<PortResultType<null>> {
    const denied = this.denyIfChild(user);
    if (denied) return portResult.fail(denied);

    const child = await this.childrenRepo.findOne({
      where: { childuserid: childUserId, userid: user.ccUserId },
    });
    if (!child) {
      return portResult.fail('子账号不存在');
    }

    await this.childrenRepo.delete({ childuserid: childUserId });
    await this.areaAccessRepo.delete({ childuserid: childUserId });
    // HLS 缓存清理：当前 Node 无对应客户端，打日志不阻断
    if (child.appId) {
      this.logger.log(
        `child deleted, skip HLS cache clean appId=${child.appId}`,
      );
    }
    return portResult.success('删除成功');
  }

  async changeSecretKey(
    user: UserForToken,
    childUserId: string,
  ): Promise<PortResultType<{ secretKey: string }>> {
    const denied = this.denyIfChild(user);
    if (denied) {
      return portResult.fail(denied);
    }

    const child = await this.childrenRepo.findOne({
      where: { childuserid: childUserId, userid: user.ccUserId },
    });
    if (!child) {
      return portResult.fail('子账号不存在');
    }
    const secretKey = getUUID(32);
    child.secretKey = secretKey;
    await this.childrenRepo.save(child);
    return portResult.success('', { secretKey });
  }

  async getAccess(
    user: UserForToken,
    childUserId: string,
  ): Promise<PortResultType<Record<string, unknown>>> {
    const denied = this.denyIfChild(user);
    if (denied) {
      return portResult.fail(denied);
    }

    const child = await this.childrenRepo.findOne({
      where: { childuserid: childUserId, userid: user.ccUserId },
    });
    if (!child) {
      return portResult.fail('子账号不存在');
    }
    const app = await this.getOrDefaultApplication(childUserId);
    return portResult.success('', {
      childuserid: child.childuserid,
      userlevel: child.userlevel,
      application: app,
    });
  }

  async updateAccess(
    user: UserForToken,
    childUserId: string,
    dto: UpdateAccessDto,
  ): Promise<PortResultType<null>> {
    const denied = this.denyIfChild(user);
    if (denied) return portResult.fail(denied);

    const child = await this.childrenRepo.findOne({
      where: { childuserid: childUserId, userid: user.ccUserId },
    });
    if (!child) {
      return portResult.fail('子账号不存在');
    }

    const app = await this.getOrDefaultApplication(childUserId);
    if (!app) {
      return portResult.fail('application 不存在');
    }

    if (dto.type === 1 && !dto.denyCatalog) {
      return portResult.fail('请选择禁止分类');
    }
    if (dto.type === 2 && !dto.allowCatalog) {
      return portResult.fail('请选择允许分类');
    }
    if (dto.permissions) {
      for (const p of dto.permissions.split(',')) {
        if (p && !APP_PERMISSIONS.has(p.trim())) {
          return portResult.fail('权限参数非法');
        }
      }
    }

    app.type = dto.type;
    app.denyCatalog = dto.denyCatalog ?? null;
    app.allowCatalog = dto.allowCatalog ?? null;
    app.permissions = dto.permissions ?? null;
    if (dto.enabled) {
      app.enabled = dto.enabled;
    }
    app.lastModified = new Date();
    await this.applicationRepo.save(app);
    return portResult.success('保存成功');
  }

  async getOrDefaultApplication(
    childUserId: string,
    downloadSourceFileCataIds?: string | null,
  ): Promise<ChildApplication | null> {
    let app = await this.applicationRepo.findOne({
      where: { childUserId },
    });
    if (app) {
      return app;
    }

    const child = await this.childrenRepo.findOne({
      where: { childuserid: childUserId },
    });
    if (!child) {
      return null;
    }

    const now = new Date();
    let appId = child.appId;
    if (!appId) {
      appId = getRandStr(10);
      child.appId = appId;
      if (!child.secretKey) {
        child.secretKey = getUUID(32);
      }
      await this.childrenRepo.save(child);
    }

    app = this.applicationRepo.create({
      appId,
      childUserId,
      userId: child.userid,
      type: 0,
      createdTime: now,
      lastModified: now,
      enabled: 'Y',
      allowDownloadCatalog: downloadSourceFileCataIds || null,
    });
    await this.applicationRepo.save(app);
    return app;
  }

  private validateCreateDto(dto: CreateUserChildrenDto): string | null {
    const level = asChildUserLevel(dto.userlevel);
    if (level === ChildUserLevel.LIVE_ADMINISTRATOR) {
      return '不支持创建直播管理员子账号';
    }
    if (level < ChildUserLevel.EDITOR || level > ChildUserLevel.DISTRIBUTOR) {
      return '用户类型不正确';
    }
    if (
      (level === ChildUserLevel.CLASSFIER ||
        level === ChildUserLevel.MAINTAINER) &&
      dto.cataid == null
    ) {
      return '请选择分类';
    }
    if (
      dto.downloadSourceFileEnabled === 'Y' &&
      !dto.downloadSourceFileCataIds
    ) {
      return '请选择允许下载原片的分类';
    }
    if (dto.childPhone && !/^[0-9]+$/.test(dto.childPhone)) {
      return '手机号格式不正确';
    }
    return null;
  }

  private validateUpdateDto(dto: UpdateUserChildrenDto): string | null {
    const level = asChildUserLevel(dto.userlevel);
    if (level === ChildUserLevel.LIVE_ADMINISTRATOR) {
      return '不支持将子账号改为直播管理员';
    }
    if (level < ChildUserLevel.EDITOR || level > ChildUserLevel.DISTRIBUTOR) {
      return '用户类型不正确';
    }
    if (
      (level === ChildUserLevel.CLASSFIER ||
        level === ChildUserLevel.MAINTAINER) &&
      dto.cataid == null
    ) {
      return '请选择分类';
    }
    if (
      dto.downloadSourceFileEnabled === 'Y' &&
      !dto.downloadSourceFileCataIds
    ) {
      return '请选择允许下载原片的分类';
    }
    return null;
  }
}
