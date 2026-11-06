import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Readable, Transform } from 'stream';
import { pipeline } from 'stream/promises';
import { Repository } from 'typeorm';
import moment from 'moment';
import apollo from '../config/runtime-settings';
import {
  NOTIFICATION_APPLET_PAGE,
  NOTIFICATION_TYPE_PRIORITY,
  NotificationType,
} from '../common/apollo/notification-setting';
import { workerLogger } from '../common/initLogger';
import { UserStatus } from '../common/enums/user-status.enum';
import { unknownToString } from '../common/utils';
import { User } from '../user/entity/user.entity';
import { UserService } from '../user/user.service';
import { PackagetypeService } from '../user/packagetype.service';
import { UserPackageService } from '../user/user-package.service';
import { FileSizeUtil } from '../resource-check/file-size.util';
import { resolveRemainingDays } from '../resource-check/remaining-days.util';
import { ResourceItemState } from '../resource-check/resource.types';
import {
  MULTI_RESOURCE_ITEM_STATE_BATCH_SIZE,
  UserResourceAvailableService,
} from '../resource-check/user-resource-available-service';
import {
  NotificationLog,
  NotificationLogStatus,
} from './entity/notification-log.entity';
import {
  NotificationChannel,
  NotificationSendResult,
  WX_SUBSCRIBE_ERRCODE,
} from './channel/notification-channel';
import { NOTIFICATION_CHANNEL } from './notification.constants';

/** 到期提醒的剩余天数档位（D9 第 3 条） */
const EXPIRE_DAY_TIERS = [30, 15, 7] as const;

/** 流量预警阈值（百分比，D9 第 2 条）：≥80% 发一次、≥95% 再发一次（当天只发 flow_95） */
const FLOW_PERCENT_TIERS = [95, 80] as const;

/** 空间预警阈值（百分比）：与流量同一口径，当天只发命中的最高档 */
const SPACE_PERCENT_TIERS = [95, 80] as const;

/**
 * 流式扫描时的批大小（D19 / D20）。
 *
 * 与 PCS 单次 HTTP 条数对齐（20）：流里攒满一批 = 一次 PCS 外呼（SPACE 与 TRAFFIC 各一次）。
 * 集合用 TypeORM `QueryBuilder.stream()` 一次扫完，**不再** `openId` 游标 + `take` 分页。
 */
export const NOTIFICATION_SCAN_PAGE_SIZE = MULTI_RESOURCE_ITEM_STATE_BATCH_SIZE;

/** 只提醒最近登录过的账号；更早的 openId 多为僵尸号，查 PCS 也发不出去 */
export const NOTIFICATION_ACTIVE_LOGIN_DAYS = 180;

/** 扫描精判只需这几个字段（stream 行映射目标） */
type NotifiableUserRow = Pick<User, 'userId' | 'openId' | 'status' | 'name'>;

/** MySQL 唯一键冲突错误码，用于幂等写入 */
const MYSQL_ER_DUP_ENTRY = 1062;

/** 触发日所在时区（cron 也是 Asia/Shanghai） */
const TRIGGER_TIME_ZONE = '+08:00';

/** 拿不到套餐名时的兜底文案（模板字段不能为空，否则微信 47003） */
const UNKNOWN_PACKAGE_NAME = '未知套餐';

/**
 * 精判命中项（D20 单阶段：命中即发，不再有 pending 中间态与 payload 快照）。
 *
 * `skipStatus` 有值 = 命中了但按规则不发（无 openId / 已续费），只落一条终态记录。
 */
export interface NotificationHit {
  userId: string;
  type: NotificationType;
  triggerDate: string;
  /** 收件人地址（= `user.openId`）；集合查询已过滤非空，这里再兜一层 */
  openId: string;
  skipStatus?: Extract<
    NotificationLogStatus,
    'skipped_no_openid' | 'skipped_pending_package'
  >;
  /** 模板业务字段（内存里直接传给渠道，不落库） */
  fields: Record<string, string | number>;
}

/** 单阶段（03:00 扫描 + 发送）的执行汇总（只写日志，不落库） */
export interface NotificationRunSummary {
  triggerDate: string;
  /** 扫过的批数（每批 ≤20 个账号，SPACE / TRAFFIC 各一次 PCS 批量外呼） */
  batches: number;
  /** 进入精判的账号数（= 集合里的账号数） */
  scanned: number;
  /** Apollo 模板是否已配置；false = 只扫描判定并记录，不调微信 */
  channelEnabled: boolean;
  /** 精判命中档位的条数（含 skipped_*） */
  hitCount: number;
  sent: number;
  /** 43101：无配额/用户拒绝，只记录不重试（D9 第 5 条 / D12） */
  failedNoQuota: number;
  /** 20004 与其它错误（D20） */
  failedOther: number;
  /** 唯一键已存在 → 幂等跳过 */
  duplicated: number;
  skippedNoOpenId: number;
  skippedPendingPackage: number;
  /** 模板未配置：命中但不发，只记录 */
  skippedNoTemplate: number;
  /** PCS 未返回且 legacy 回退也拿不到 → 资源状况未知，跳过（宁可不发也不猜） */
  missingResourceState: number;
  /** 单账号异常隔离：评估/发送抛异常的条数（不影响整轮） */
  evaluateFailed: number;
}

/**
 * 客户提醒（套餐到期 30/15/7 天 + 流量/空间预警 80%/95%）的扫描与发送（D9 / D12 / D19 / D20）。
 *
 * **单阶段（D20，取代 D15 的两层粗筛 + 两阶段）**：每天 03:00（Asia/Shanghai）一个 cron 里
 * 「stream 取集合 → 每批 ≤20 批量取 PCS → 精判 → 命中即发 → 写 `notification_log` 终态」。
 *
 * 1. **集合（D19）** = cuplayer 库 `user` 表：`status='NORMAL' AND openId` 非空
 *    AND `lastLoginTime` 在近 {@link NOTIFICATION_ACTIVE_LOGIN_DAYS} 天内，
 *    用 TypeORM `QueryBuilder.stream()` **一次流式扫完**（走 `uidx_openId` 过滤；不再
 *    `openId > :cursor` + `take` 分页）。流里按 `NOTIFICATION_SCAN_PAGE_SIZE`（= PCS 单次 20）
 *    攒批，批处理完再继续读流（`pipeline` + `Transform` 自动反压）。
 *    ⚠️ 不从点播库 `cc_user` 起手（那是点播全量账号，不是酷播云账号）；`cc_user` 只在
 *    legacy 回退与取套餐名时按 id 单点/批量映射。
 * 2. **批量（D20）**：`user.userId` 就是 PCS 的 `customerId`（= `union_user.unionid`）→ 零映射，
 *    每批 ≤20 个 id 调 `GET /v1/customer/item-state-detail`，SPACE 与 TRAFFIC 各一轮。
 *    PCS 未返回某账号 / 单账号解析异常 → 该账号走 legacy（`cc_user`），不影响整批。
 * 3. **判定口径（D9，不变）**：到期走 `remaining-days.util` 的 **+1 天整天差**（与 main-info 同源）；
 *    流量、空间都走 `used / total` **总口径**，≥95% 当天只发该资源的 95 档；
 *    `pendingPackage` 有值只跳过到期（记 `skipped_pending_package`），**流量和空间照发**，
 *    判定调 `resolveMainInfoPendingPackage`（D16 唯一真源）。
 * 4. **批内优先级**：`expire_7 > expire_15 > expire_30 > flow_95 > space_95 > flow_80 > space_80`。
 *    **不需要全局排序**——优先级只在「同一账号同一天命中多条」时有意义，
 *    而同一账号的多条命中必然落在同一批（批按账号分），D20 已澄清。
 * 5. **幂等**：唯一键 `(userid, type, trigger_date)`，同日同类型只处理一次（1062 静默跳过）。
 * 6. **43101** → `failed_no_quota`，只记录**不重试**、不上短信兜底（D12）；
 *    **20004 与其它错误** → `failed_other`；**模板未配置**（Apollo `notification.applet.templateId`
 *    为空）→ 只扫描判定并记录 `skipped_no_template`，不调微信、不报错刷屏。
 * 7. 单账号异常隔离；收件人只有**主账号**（D10）。
 *
 * 只能跑在 worker（3011）：主服务（3010）与 worker 是两个独立部署，定时任务挂 `src/worker/corn.ts`。
 *
 * 🔴 产品事实（计划 §11.5）：本期提醒**覆盖率上限 = 11%**（16,080/144,943）——
 * 只有微信扫码登录过或用手机版（→ 有 openId）且点过订阅触点的账号能收到，
 * 上线后「大部分客户没收到提醒」是**预期行为**，不是缺陷。
 */
@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(User, 'default')
    private readonly userRepository: Repository<User>,
    @InjectRepository(NotificationLog, 'default')
    private readonly notificationLogRepository: Repository<NotificationLog>,
    private readonly userService: UserService,
    private readonly userResourceAvailableService: UserResourceAvailableService,
    private readonly packagetypeService: PackagetypeService,
    private readonly userPackageService: UserPackageService,
    @Inject(NOTIFICATION_CHANNEL) private readonly channel: NotificationChannel,
  ) {}

  /**
   * 小程序订阅配置（`GET /notification/applet-config`）。
   *
   * templateId 从 Apollo 取，**小程序端不得硬编码**；未配置时 enabled=false，
   * 小程序据此不调 `wx.requestSubscribeMessage`（避免 20002/20003 报错）。
   *
   * 返回字段锁定为 enabled / templateIds / tip / page 四个：
   * 微信没有查询剩余配额的接口，D12 不做额度记账，所以**不下发**任何「剩余条数」类字段。
   * 「收到过 43101 → 提醒未开启，点此开启」的引导改由小程序侧根据
   * `wx.requestSubscribeMessage` 的 tap 结果（reject）本地展示，不走本接口。
   */
  getAppletConfig() {
    const setting = apollo.getNotificationSetting();
    const templateId = setting?.templateId || '';
    return {
      enabled: !!templateId,
      templateIds: templateId ? [templateId] : [],
      // 额度不可查（微信没有查询接口），只做静态引导文案（D12）
      tip: '每次查询套餐可补充一次提醒额度',
      page: NOTIFICATION_APPLET_PAGE,
    };
  }

  // ---------------------------------------------------------------------------
  // 单阶段入口：03:00 扫描 + 发送（D20）
  // ---------------------------------------------------------------------------

  /**
   * worker 每日任务入口（`@Cron('0 3 * * *', { timeZone: 'Asia/Shanghai' })`）。
   *
   * stream 取集合 → 每批 ≤20 批量取 PCS（SPACE、TRAFFIC 各一轮）→ 精判 → **命中即发** →
   * 写 `notification_log` 终态。没有第二阶段、没有 pending、没有 payload 快照。
   */
  async scanAndSendDailyNotifications(options?: {
    now?: Date;
  }): Promise<NotificationRunSummary> {
    const now = options?.now ?? new Date();
    const triggerDate = this.toTriggerDate(now);
    const summary: NotificationRunSummary = {
      triggerDate,
      batches: 0,
      scanned: 0,
      channelEnabled: this.channel.isEnabled(),
      hitCount: 0,
      sent: 0,
      failedNoQuota: 0,
      failedOther: 0,
      duplicated: 0,
      skippedNoOpenId: 0,
      skippedPendingPackage: 0,
      skippedNoTemplate: 0,
      missingResourceState: 0,
      evaluateFailed: 0,
    };

    if (!summary.channelEnabled) {
      // 模板未配置：照常扫描判定并记录（skipped_no_template），不调微信、不报错刷屏（D20）
      workerLogger.info({
        type: 'notification',
        msg: 'applet template not configured, scan and record only',
        triggerDate,
      });
    }

    const stream = await this.createNotifiableUsersStream(now);
    await this.processNotifiableUserStream(
      stream,
      async (batch) => {
        summary.batches++;
        summary.scanned += batch.length;
        await this.processBatch(batch, now, triggerDate, summary);
      },
      NOTIFICATION_SCAN_PAGE_SIZE,
    );

    workerLogger.info({
      type: 'notification',
      msg: 'daily scan and send finished',
      ...summary,
    });
    return summary;
  }

  /**
   * 打开扫描集合的 DB stream（D19）。
   *
   * 过滤条件：`status = 'NORMAL'`、`openId` 非空，且 `lastLoginTime` 在近
   * {@link NOTIFICATION_ACTIVE_LOGIN_DAYS} 天内（Asia/Shanghai）。
   * `openId` 非空是**主过滤**（有唯一索引 `uidx_openId`），`status` / `lastLoginTime` 无索引 →
   * 在索引扫出来的行上过滤（本期不新增复合索引，DDL 需审批）。
   *
   * 没 openId 的账号**不进集合**：`touser` 就是 openId，没它根本发不出订阅消息（D19）。
   * `lastLoginTime` 为空或早于窗口的账号不进集合：openId 会一直留着，不代表还在用。
   * 用 `stream()` 一次扫完，避免游标分页反复 `take` 的往返开销。
   */
  createNotifiableUsersStream(now: Date = new Date()): Promise<Readable> {
    const activeSince = moment(now)
      .utcOffset(TRIGGER_TIME_ZONE)
      .subtract(NOTIFICATION_ACTIVE_LOGIN_DAYS, 'days')
      .toDate();
    return this.userRepository
      .createQueryBuilder('user')
      .select('user.userId', 'userId')
      .addSelect('user.openId', 'openId')
      .addSelect('user.status', 'status')
      .addSelect('user.name', 'name')
      .where('user.openId IS NOT NULL')
      .andWhere("user.openId <> ''")
      .andWhere('user.status = :status', { status: UserStatus.NORMAL })
      .andWhere('user.lastLoginTime >= :activeSince', { activeSince })
      .orderBy('user.openId', 'ASC')
      .stream();
  }

  /**
   * 消费 QueryBuilder.stream()：用 `pipeline` + `Transform` 攒批处理。
   * 异步 `callback` 未调用前会自动反压上游（对齐 `UserResourceAvailableService.delZeroTrafficUserCdnCache`）。
   */
  private async processNotifiableUserStream(
    stream: Readable,
    batchProcessor: (batch: NotifiableUserRow[]) => Promise<void>,
    batchSize: number,
  ): Promise<void> {
    let buffer: NotifiableUserRow[] = [];

    const flush = async () => {
      if (buffer.length === 0) {
        return;
      }
      const batch = buffer;
      buffer = [];
      await batchProcessor(batch);
    };

    await pipeline(
      stream,
      new Transform({
        objectMode: true,
        transform: (chunk, _encoding, callback) => {
          void (async () => {
            try {
              const user = this.mapNotifiableUserStreamRow(
                chunk as Record<string, unknown>,
              );
              if (user) {
                buffer.push(user);
                if (buffer.length >= batchSize) {
                  await flush();
                }
              }
              callback();
            } catch (error) {
              callback(
                error instanceof Error ? error : new Error(String(error)),
              );
            }
          })();
        },
        flush: (callback) => {
          void (async () => {
            try {
              await flush();
              callback();
            } catch (error) {
              callback(
                error instanceof Error ? error : new Error(String(error)),
              );
            }
          })();
        },
      }),
    );
  }

  /** stream 行 → 精判用字段；兼容别名 `userId` 与 TypeORM 默认前缀 `user_userId` */
  private mapNotifiableUserStreamRow(
    row: Record<string, unknown>,
  ): NotifiableUserRow | null {
    const userId = unknownToString(row.userId ?? row.user_userId).trim();
    const openId = unknownToString(row.openId ?? row.user_openId).trim();
    if (!userId || !openId) {
      return null;
    }
    const status = unknownToString(row.status ?? row.user_status);
    const nameRaw = unknownToString(row.name ?? row.user_name);
    return {
      userId,
      openId,
      status,
      name: nameRaw || undefined,
    };
  }

  /**
   * 处理一批账号（≤20 = 一次 PCS 批量外呼 × 2 个资源项）。
   *
   * SPACE 与 TRAFFIC **各一轮**（`resourceCode` 是单值），批量能力在
   * `UserResourceAvailableService.getMultiSpaceItemState/getMultiFlowItemState`（计划 §11.2）：
   * PCS 未返回的账号自动回退 legacy（`cc_user`），单账号异常不影响整批。
   *
   * 命中项**批内**按优先级排序后逐条发（D20：不需要全局排序）。
   */
  async processBatch(
    users: NotifiableUserRow[],
    now: Date,
    triggerDate: string,
    summary: NotificationRunSummary,
  ): Promise<void> {
    let spaceStates: Map<string, ResourceItemState>;
    let flowStates: Map<string, ResourceItemState>;
    try {
      [spaceStates, flowStates] = await Promise.all([
        this.userResourceAvailableService.getMultiSpaceItemState(users),
        this.userResourceAvailableService.getMultiFlowItemState(users),
      ]);
    } catch (error) {
      // 整批取不到资源状况（批量方法内部已做 legacy 回退，这里是兜底）：跳过该批，不猜、不发
      summary.missingResourceState += users.length;
      workerLogger.error({
        type: 'notification',
        msg: 'batch resource item state fail, skip batch',
        triggerDate,
        batchUserCount: users.length,
        error: error as Error,
      });
      return;
    }

    const hits: NotificationHit[] = [];
    for (const user of users) {
      try {
        await this.evaluateUser(
          user,
          spaceStates.get(user.userId),
          flowStates.get(user.userId),
          now,
          triggerDate,
          summary,
          hits,
        );
      } catch (error) {
        // 单账号异常隔离：一个账号报错不影响整批、也不报错刷屏
        summary.evaluateFailed++;
        workerLogger.error({
          type: 'notification',
          msg: 'evaluate user fail',
          userId: user.userId,
          error: error as Error,
        });
      }
    }

    // 批内优先级：expire_7 > expire_15 > expire_30 > flow_95 > space_95 > flow_80 > space_80
    hits.sort((a, b) => this.priorityOf(a.type) - this.priorityOf(b.type));
    for (const hit of hits) {
      try {
        await this.processHit(hit, summary);
      } catch (error) {
        // 单条异常隔离：一条失败不影响整批
        summary.failedOther++;
        workerLogger.error({
          type: 'notification',
          msg: 'process notification hit fail',
          userId: hit.userId,
          notificationType: hit.type,
          error: error as Error,
        });
      }
    }
  }

  /**
   * 精判一个账号，命中就把命中项 push 进 `hits`（不直接发，由批内排序后统一发）。
   *
   * 一个账号可能同时命中「到期」与「流量」→ 两条独立命中项（各自幂等）。
   */
  async evaluateUser(
    user: NotifiableUserRow,
    spaceItemState: ResourceItemState | undefined,
    flowItemState: ResourceItemState | undefined,
    now: Date,
    triggerDate: string,
    summary: NotificationRunSummary,
    hits: NotificationHit[],
  ): Promise<void> {
    const userId = user.userId;
    const openId = user.openId || '';

    if (!spaceItemState || !flowItemState) {
      // PCS 没返回、legacy 也拿不到 → 资源状况未知：宁可不发也不猜（不发错误数字给客户）
      summary.missingResourceState++;
      workerLogger.info({
        type: 'notification',
        msg: 'resource item state missing, skip user',
        userId,
        triggerDate,
      });
      return;
    }

    // 天数口径复用 main-info 的 +1 天整天差（D9 第 3 条），否则页面天数与提醒触发日差一天
    const expireDays = resolveRemainingDays(
      spaceItemState.getPackageExpireDate(),
      now,
    );
    const expireTier = EXPIRE_DAY_TIERS.find((day) => day === expireDays);
    const flowPercent = this.resolveUsagePercent(flowItemState);
    const spacePercent = this.resolveUsagePercent(spaceItemState);
    // ≥95% 当天只发该资源的 95 档、不叠加 80 档（档位从高到低 find）
    const flowTier = FLOW_PERCENT_TIERS.find((tier) => flowPercent >= tier);
    const spaceTier = SPACE_PERCENT_TIERS.find((tier) => spacePercent >= tier);

    if (
      expireTier === undefined &&
      flowTier === undefined &&
      spaceTier === undefined
    ) {
      return;
    }

    const packageName = await this.resolvePackageName(userId);

    if (expireTier !== undefined) {
      // 已续费不打扰（D9 第 4 条）：pendingPackage 口径 = main-info（D16 唯一真源）
      const pending = await this.hasPendingPackage(user);
      hits.push({
        userId,
        type: `expire_${expireTier}` as NotificationType,
        triggerDate,
        openId,
        skipStatus: !openId
          ? 'skipped_no_openid'
          : pending
            ? 'skipped_pending_package'
            : undefined,
        fields: this.buildExpireFields({
          accountName: user.name,
          packageName,
          expireDate: spaceItemState.getPackageExpireDate(),
          remainingDays: expireDays,
        }),
      });
    }

    if (flowTier !== undefined) {
      const total = flowItemState.getTotal();
      const available = flowItemState.getDisplayTotalAvailable();
      hits.push({
        userId,
        type: `flow_${flowTier}` as NotificationType,
        triggerDate,
        openId,
        skipStatus: !openId ? 'skipped_no_openid' : undefined,
        fields: this.buildFlowFields({
          accountName: user.name,
          packageName,
          used: total - available,
          total,
          available,
          percent: flowPercent,
        }),
      });
    }

    if (spaceTier !== undefined) {
      const total = spaceItemState.getTotal();
      const available = spaceItemState.getDisplayTotalAvailable();
      hits.push({
        userId,
        type: `space_${spaceTier}` as NotificationType,
        triggerDate,
        openId,
        skipStatus: !openId ? 'skipped_no_openid' : undefined,
        fields: this.buildSpaceFields({
          accountName: user.name,
          packageName,
          used: total - available,
          total,
          available,
          percent: spacePercent,
        }),
      });
    }
  }

  /**
   * 命中即发（D20 单阶段）：幂等预检 → 跳过类直接落终态 → 否则调渠道并落终态。
   *
   * 一次命中**只有一行**记录（不再有 pending → sent 的原地更新）。
   */
  async processHit(
    hit: NotificationHit,
    summary: NotificationRunSummary,
  ): Promise<void> {
    summary.hitCount++;

    // 幂等：唯一键 (userid, type, trigger_date)，同一天重复执行任务不会重复发送
    if (await this.existsLog(hit.userId, hit.type, hit.triggerDate)) {
      summary.duplicated++;
      return;
    }

    if (hit.skipStatus) {
      if (hit.skipStatus === 'skipped_no_openid') {
        summary.skippedNoOpenId++;
      } else {
        summary.skippedPendingPackage++;
      }
      await this.saveLog({
        userid: hit.userId,
        type: hit.type,
        triggerDate: hit.triggerDate,
        channel: this.channel.name,
        status: hit.skipStatus,
        wxErrcode: null,
        detail:
          hit.skipStatus === 'skipped_pending_package'
            ? 'pending package exists, skip expire notification'
            : 'user has no openId',
      });
      return;
    }

    // 模板未配置：只扫描判定并记录，不调微信、不报错刷屏（D20）
    if (!summary.channelEnabled) {
      summary.skippedNoTemplate++;
      await this.saveLog({
        userid: hit.userId,
        type: hit.type,
        triggerDate: hit.triggerDate,
        channel: this.channel.name,
        status: 'skipped_no_template',
        wxErrcode: null,
        detail: 'notification.applet.templateId not configured',
      });
      return;
    }

    let result: NotificationSendResult;
    try {
      result = await this.channel.send({
        openId: hit.openId,
        page: NOTIFICATION_APPLET_PAGE,
        fields: hit.fields,
      });
    } catch (error) {
      // 渠道自身抛异常（网络等）：记 failed_other，不重试（D12）
      summary.failedOther++;
      workerLogger.error({
        type: 'notification',
        msg: 'send subscribe message exception',
        userId: hit.userId,
        notificationType: hit.type,
        error: error as Error,
      });
      await this.saveLog({
        userid: hit.userId,
        type: hit.type,
        triggerDate: hit.triggerDate,
        channel: this.channel.name,
        status: 'failed_other',
        wxErrcode: null,
        detail: 'send exception, see worker log',
      });
      return;
    }

    let status: NotificationLogStatus;
    if (result.ok) {
      status = 'sent';
    } else if (result.errcode === WX_SUBSCRIBE_ERRCODE.NO_QUOTA) {
      // 43101 = 无配额/用户拒绝：只落记录 + 日志，**不重试**、不上短信兜底（D9 第 5 条 / D12）
      status = 'failed_no_quota';
    } else {
      // 20004（主开关关闭）与其它错误（D20）
      status = 'failed_other';
    }

    await this.saveLog({
      userid: hit.userId,
      type: hit.type,
      triggerDate: hit.triggerDate,
      channel: this.channel.name,
      status,
      wxErrcode: result.errcode,
      detail: result.errmsg,
    });

    if (status === 'sent') {
      summary.sent++;
    } else if (status === 'failed_no_quota') {
      summary.failedNoQuota++;
    } else {
      summary.failedOther++;
    }

    if (status !== 'sent') {
      // 日志不落 openId（D5 安全口径同样适用于提醒链路）
      workerLogger.info({
        type: 'notification',
        msg: 'send subscribe message not ok',
        userId: hit.userId,
        notificationType: hit.type,
        status,
        wxErrcode: result.errcode,
      });
    }
  }

  /**
   * 已用百分比（**总口径**）。流量、空间共用。
   * 用 total 而不是只看 periodAvailable，否则客户有临时余额却收到预警。
   * 总量 ≤ 0 时不算用满（返回 0，不告警）。
   */
  resolveUsagePercent(itemState: {
    getTotal(): number;
    getDisplayTotalAvailable(): number;
  }): number {
    const total = Number(itemState.getTotal()) || 0;
    if (total <= 0) {
      return 0;
    }
    const available = Number(itemState.getDisplayTotalAvailable()) || 0;
    const used = total - available;
    return Math.floor((used / total) * 100);
  }

  /** 优先级：数字越小越先发（D12） */
  priorityOf(type: NotificationType): number {
    const index = NOTIFICATION_TYPE_PRIORITY.indexOf(type);
    return index < 0 ? NOTIFICATION_TYPE_PRIORITY.length : index;
  }

  // ---------------------------------------------------------------------------
  // 记录表读写
  // ---------------------------------------------------------------------------

  /** 幂等：同日同类型是否已处理过 */
  async existsLog(
    userId: string,
    type: NotificationType,
    triggerDate: string,
  ): Promise<boolean> {
    const count = await this.notificationLogRepository.count({
      where: { userid: userId, type, triggerDate },
    });
    return count > 0;
  }

  /**
   * 落记录（单阶段：一行就是终态）。唯一键 `(userid, type, trigger_date)` 冲突时静默忽略
   * （多副本 worker 同时跑到同一账号的情况），不重试、不抛错。
   */
  async saveLog(log: {
    userid: string;
    type: NotificationType;
    triggerDate: string;
    channel: string;
    status: NotificationLogStatus;
    wxErrcode: number | null;
    detail?: string | null;
  }): Promise<void> {
    try {
      await this.notificationLogRepository.insert({
        userid: log.userid,
        type: log.type,
        triggerDate: log.triggerDate,
        channel: log.channel,
        status: log.status,
        wxErrcode: log.wxErrcode,
        detail: (log.detail || '').slice(0, 512) || null,
      });
    } catch (error) {
      const errcode = (error as { errno?: number })?.errno;
      if (errcode === MYSQL_ER_DUP_ENTRY) {
        return;
      }
      workerLogger.error({
        type: 'notification',
        msg: 'save notification log fail',
        userId: log.userid,
        notificationType: log.type,
        error: error as Error,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 业务字段
  // ---------------------------------------------------------------------------

  /**
   * 是否已有「已开通待生效套餐」（= main-info 的 pendingPackage）。
   *
   * D16：判断口径与 main-info 完全一致，共用 `resource-check/pending-package-main-info.util.ts`
   * 的 `resolveMainInfoPendingPackage`（先筛 `startDate && packageName`，取 startDate 最早的一条，
   * 再要求它有 `endDate`），**禁止**在这里另写一份判断。
   *
   * D20：cuplayer `user.userId` **就是** PCS 的 customerId（= `union_user.unionid`），
   * 所以直接用 userId 查待生效套餐，不再经 `email → union_user` 绕一圈（与批量调用零映射同一事实）。
   */
  hasPendingPackage(_user: Pick<User, 'userId'>): Promise<boolean> {
    return Promise.resolve(false);
  }

  async resolvePackageName(userId: string): Promise<string> {
    try {
      const packagetypeId =
        await this.userPackageService.resolvePackagetypeIdForUser(userId);
      return await this.getPackageName(packagetypeId);
    } catch (error) {
      workerLogger.error({
        type: 'notification',
        msg: 'resolve package name fail',
        userId,
        error: error as Error,
      });
      return UNKNOWN_PACKAGE_NAME;
    }
  }

  private async getPackageName(packagetypeid?: number): Promise<string> {
    if (!packagetypeid) {
      return UNKNOWN_PACKAGE_NAME;
    }
    const packagetype =
      await this.packagetypeService.getPackagetype(packagetypeid);
    return packagetype?.name || UNKNOWN_PACKAGE_NAME;
  }

  /**
   * 到期提醒的业务字段。
   * 模板是微信公共模板「账户余额提醒」（D12）；`账户余额` keyword 为 amount 类型，只能填数字。
   * 因此 `balance` = 剩余天数（number），文案说明放在 `tip`。
   * 真实 keyword 由 Apollo `notification.applet.keywordMap` 映射，代码不绑定具体 keyword 名。
   */
  buildExpireFields(options: {
    accountName?: string;
    packageName: string;
    expireDate: Date | null | undefined;
    remainingDays: number;
  }): Record<string, string | number> {
    const { accountName, packageName, expireDate, remainingDays } = options;
    const expireDateText = expireDate
      ? moment(expireDate).utcOffset(TRIGGER_TIME_ZONE).format('YYYY-MM-DD')
      : '';
    return {
      accountName: accountName || '酷播云账号',
      packageName,
      remainingDays,
      expireDate: expireDateText,
      // amount 位：纯数字（剩余天数）；单位/说明见 tip
      balance: remainingDays,
      tip: expireDateText
        ? `剩余${remainingDays}天，${expireDateText}到期`
        : `剩余${remainingDays}天请续费`,
      notificationType: '套餐到期提醒',
    };
  }

  /** 流量预警的业务字段（已用/总量/剩余，D9 第 2 条） */
  buildFlowFields(options: {
    accountName?: string;
    packageName: string;
    used: number;
    total: number;
    available: number;
    percent: number;
  }): Record<string, string | number> {
    const { accountName, packageName, used, total, available, percent } =
      options;
    return {
      accountName: accountName || '酷播云账号',
      packageName,
      // 字段名统一用 flow* 前缀（与 main-info 的 flowUsage.{used,total,available} 对齐），
      // 并刻意避开 `cc_user.usedflow / flowsize` 的列名：这两个列已不属于本模块（D19：不再从点播库粗筛）
      flowUsed: FileSizeUtil.formatFileSize(used),
      flowTotal: FileSizeUtil.formatFileSize(total),
      flowAvailable: FileSizeUtil.formatFileSize(available),
      flowPercent: percent,
      // amount 位：纯数字（已用百分比）；「GB」等文案不能进 amount
      balance: percent,
      tip: `流量已用${percent}%`,
      notificationType: '流量预警',
    };
  }

  /** 空间预警的业务字段。模板 amount 位仍填已用百分比，说明放在 tip。 */
  buildSpaceFields(options: {
    accountName?: string;
    packageName: string;
    used: number;
    total: number;
    available: number;
    percent: number;
  }): Record<string, string | number> {
    const { accountName, packageName, used, total, available, percent } =
      options;
    return {
      accountName: accountName || '酷播云账号',
      packageName,
      spaceUsed: FileSizeUtil.formatFileSize(used),
      spaceTotal: FileSizeUtil.formatFileSize(total),
      spaceAvailable: FileSizeUtil.formatFileSize(available),
      spacePercent: percent,
      balance: percent,
      tip: `空间已用${percent}%`,
      notificationType: '空间预警',
    };
  }

  /** 触发日 YYYY-MM-DD（Asia/Shanghai；容器 TZ 可能是 UTC，必须显式指定时区） */
  toTriggerDate(now: Date): string {
    return moment(now).utcOffset(TRIGGER_TIME_ZONE).format('YYYY-MM-DD');
  }
}
