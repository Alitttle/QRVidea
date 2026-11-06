import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ResourceItemState,
  UserState,
  ResourceCodeConst,
  YesNoStatus,
} from './resource.types';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { SpaceStatManager } from './space-stat-manager.service';
import { FlowManager } from './flow-manager.service';
import { UserConfigManager } from './user-config-manager.service';
import { AvailableTraffic } from '../user/entity/available-traffic.entity';
import { VideoPoolEntityFactory } from '../video/entity/video_pool.entity';
import { MATERIAL_REQUEST_USER_ID_SET } from '../common/redisStaticVal';
import { pipeline } from 'stream/promises';
import { Transform } from 'stream';
import { chunkArray, ONE_DAY_MS, uniqueArray } from '../common/utils';
import { workerLogger } from '../common/initLogger';
import { env } from '../config';
import { UserPackageService } from '../user/user-package.service';
import config from '../config';
import { STORAGE_EXCLUDED_VIDEO_STATUSES } from './video-storage-status';

/** 私有化买断：空间/流量视为无限（展示与校验均放行） */
const PRIVATE_UNLIMITED = Number.MAX_SAFE_INTEGER;

/** 批量取本地资源状况时的单批条数。 */
export const MULTI_RESOURCE_ITEM_STATE_BATCH_SIZE = 20;

/** 批量取资源状况的入参账号。墨西哥 userId 即账号 id，不映射联合用户。 */
export interface MultiResourceUser {
  userId: string;
}

@Injectable()
export class UserResourceAvailableService {
  constructor(
    @InjectRepository(AvailableTraffic, 'polyv')
    private availableTrafficRepository: Repository<AvailableTraffic>,

    @InjectRedis()
    private readonly redis: Redis,

    private readonly spaceStatManager: SpaceStatManager,
    private readonly flowManager: FlowManager,
    private readonly userConfigManager: UserConfigManager,
    private readonly userPackageService: UserPackageService,
  ) {}

  async isFlowAvailable(userId: string): Promise<boolean> {
    if (this.isPrivateUnlimited()) {
      return true;
    }
    const flowItemState = await this.getFlowItemStateByUserId(userId);
    return flowItemState.isAvailable();
  }

  async isFlowAvailableByUserId(userId: string): Promise<boolean> {
    return this.isFlowAvailable(userId);
  }

  async getFlowItemStateByUserId(userId: string): Promise<ResourceItemState> {
    return this.getResourceItemStateByUserId(userId, ResourceCodeConst.TRAFFIC);
  }

  async isNotSpaceAvailable(userId: string): Promise<boolean> {
    return !(await this.isSpaceAvailable(userId));
  }

  async isSpaceAvailable(userId: string): Promise<boolean> {
    if (this.isPrivateUnlimited()) {
      return true;
    }
    const spaceItemState = await this.getSpaceItemStateByUserId(userId);
    return spaceItemState.isAvailable();
  }

  async isServiceExpired(userId: string): Promise<boolean> {
    if (this.isPrivateUnlimited()) {
      return false;
    }
    const spaceItemState = await this.getSpaceItemStateByUserId(userId);
    return spaceItemState.isNoAmountAndServiceExpired();
  }

  async getSpaceItemStateByUserId(userId: string): Promise<ResourceItemState> {
    return this.getResourceItemStateByUserId(userId, ResourceCodeConst.SPACE);
  }

  getUsedFlow(flowItemState: ResourceItemState): number {
    return flowItemState.getTotal() - flowItemState.getDisplayTotalAvailable();
  }

  async getUsedFlowByUserId(userId: string): Promise<number> {
    const flowItemState = await this.getFlowItemStateByUserId(userId);
    return this.getUsedFlow(flowItemState);
  }

  getUsedSpace(spaceItemState: ResourceItemState): number {
    return (
      spaceItemState.getTotal() - spaceItemState.getDisplayTotalAvailable()
    );
  }

  async getUsedSpaceByUserId(userId: string): Promise<number> {
    const spaceItemState = await this.getSpaceItemStateByUserId(userId);
    return this.getUsedSpace(spaceItemState);
  }

  async getFlowAvailable(userId: string): Promise<number> {
    const flowItemState = await this.getFlowItemStateByUserId(userId);
    return flowItemState.getDisplayTotalAvailable();
  }

  async getSpaceAvailable(userId: string): Promise<number> {
    const spaceItemState = await this.getSpaceItemStateByUserId(userId);
    return spaceItemState.getDisplayTotalAvailable();
  }

  async getSpaceAvailableWithAmount(userId: string): Promise<number> {
    return this.getSpaceAvailable(userId);
  }

  async getResourceItemStateByUserId(
    userId: string,
    resourceCode: ResourceCodeConst,
  ): Promise<ResourceItemState> {
    if (this.isPrivateUnlimited()) {
      return this.createUnlimitedResourceItemState(userId);
    }
    const userState = await this.buildUserState(userId);
    return this.resolveLegacyResourceItemState(userState, resourceCode);
  }

  /** 私有化：空间/流量不限额，始终可用 */
  private isPrivateUnlimited(): boolean {
    return config.deployMode === 'private';
  }

  private createUnlimitedResourceItemState(userId: string): ResourceItemState {
    const state = new ResourceItemState(userId);
    state.setAmount(0);
    state.setRealTimeTotalAvailable(PRIVATE_UNLIMITED);
    state.setSnapshotTotalAvailable(PRIVATE_UNLIMITED);
    state.setDisplayTotalAvailable(PRIVATE_UNLIMITED);
    state.setDisplayDetail({
      totalAvailable: PRIVATE_UNLIMITED,
      periodAvailable: PRIVATE_UNLIMITED,
      tempAvailable: 0,
      permanentAvailable: PRIVATE_UNLIMITED,
    });
    state.setGrayUser(false);
    state.setTotal(PRIVATE_UNLIMITED);
    // 远期过期，避免 UI 显示「已过期」
    state.setPackageExpireDate(
      new Date(Date.now() + 100 * 365 * 24 * 60 * 60 * 1000),
    );
    state.setState(1);
    state.setNoAmountAndOutOfAvailable(false);
    state.setNoAmountAndServiceExpired(false);
    return state;
  }

  // ---------------------------------------------------------------------------
  // 批量版（计划 §11.2 / D20）：结构照抄只读参考仓
  // vod-core/src/main/java/net/polyv/service/impl/MultiUserResourceAvailableService.java
  //
  // ⚠️ 红线：只**新增**批量方法，上面单个版（getResourceItemState / getSpaceItemState /
  // getFlowItemState / getResourceItemStateWithCache / resolveResourceItemState /
  // resolveLegacyResourceItemState）的行为一字未动 —— main-info 与上传前 space-check 都在用。
  // ---------------------------------------------------------------------------

  /**
   * 批量获取多个账号的**空间**资源状况。
   *
   * @param users 账号列表（只需 `userId`，= PCS customerId）
   * @returns key = 传入的 `userId`；PCS 未返回**且** legacy 也拿不到的账号不在 map 里（调用方按「未知」处理）
   */
  async getMultiSpaceItemState(
    users: MultiResourceUser[],
  ): Promise<Map<string, ResourceItemState>> {
    return await this.getMultiResourceItemState(users, ResourceCodeConst.SPACE);
  }

  /**
   * 批量获取多个账号的**流量**资源状况。
   *
   * @param users 账号列表（只需 `userId`，= PCS customerId）
   * @returns key = 传入的 `userId`；PCS 未返回**且** legacy 也拿不到的账号不在 map 里
   */
  async getMultiFlowItemState(
    users: MultiResourceUser[],
  ): Promise<Map<string, ResourceItemState>> {
    return await this.getMultiResourceItemState(
      users,
      ResourceCodeConst.TRAFFIC,
    );
  }

  /**
   * 批量获取多个账号的某个资源项状况。
   * 墨西哥按本地套餐与用量计算，不请求 PCS。
   */
  async getMultiResourceItemState(
    users: MultiResourceUser[],
    resourceCode: ResourceCodeConst,
  ): Promise<Map<string, ResourceItemState>> {
    const result = new Map<string, ResourceItemState>();
    const userIds = uniqueArray(
      (users || [])
        .map((user) => String(user?.userId || '').trim())
        .filter(Boolean),
    );
    if (!userIds.length) {
      return result;
    }

    for (const chunk of chunkArray(
      userIds,
      MULTI_RESOURCE_ITEM_STATE_BATCH_SIZE,
    )) {
      await this.resolveMultiResourceItemStateChunk(
        chunk,
        resourceCode,
        result,
      );
    }
    return result;
  }

  /** 一批账号走本地资源口径；单账号失败不影响其余账号。 */
  private async resolveMultiResourceItemStateChunk(
    userIds: string[],
    resourceCode: ResourceCodeConst,
    result: Map<string, ResourceItemState>,
  ): Promise<void> {
    for (const userId of userIds) {
      try {
        result.set(
          userId,
          await this.getResourceItemStateByUserId(userId, resourceCode),
        );
      } catch (error) {
        workerLogger.error({
          type: 'multiResourceItemState',
          msg: 'local resource item state fail',
          userId,
          resourceCode,
          error: error as Error,
        });
      }
    }
  }

  async reloadStateCacheAndUpdateStatus(userId: string): Promise<void> {
    const userConfig = await this.userConfigManager.getUserConfig(userId);

    if (userConfig) {
      for (const resourceCode of ResourceCodeConst.getVodResource()) {
        const resourceItemState = await this.getResourceItemStateByUserId(
          userId,
          resourceCode,
        );

        if (
          resourceItemState.isAvailable() &&
          userConfig.status === YesNoStatus.NO
        ) {
          userConfig.status = YesNoStatus.YES;
          await this.userConfigManager.updateUserConfig(userConfig);
        } else if (
          resourceItemState.isNoAmountAndServiceExpired() &&
          userConfig.status === YesNoStatus.YES
        ) {
          userConfig.status = YesNoStatus.NO;
          await this.userConfigManager.updateUserConfig(userConfig);
        }
      }
    }
  }

  async buildUserState(userId: string): Promise<UserState> {
    const userState = new UserState();
    userState.setUserId(userId);

    let availableTraffic =
      await this.userPackageService.getAvailableTraffic(userId);
    if (!availableTraffic) {
      try {
        availableTraffic =
          await this.userPackageService.provisionDefaultPackage(userId);
      } catch (error) {
        workerLogger.error({
          type: 'provisionDefaultPackage',
          userId,
          error: error as Error,
        });
      }
    }

    if (availableTraffic) {
      userState.setTotalSpace(availableTraffic.space || 0);
      userState.setTotalFlow(availableTraffic.flow || 0);
      userState.setExpirationTime(
        availableTraffic.expirationtime || new Date(),
      );
    } else {
      userState.setTotalSpace(0);
      userState.setTotalFlow(0);
      userState.setExpirationTime(new Date());
    }

    const [materialSpace, videoSpace] = await Promise.all([
      this.spaceStatManager.getSumSpace(userId),
      this.sumActiveVideoSize(userId),
    ]);
    const usedFlow = await this.getTotalUsedFlow(userId, availableTraffic);

    userState.setUsedSpace(materialSpace + videoSpace);
    userState.setUsedFlow(usedFlow);

    return userState;
  }

  async convertFromUserId(userId: string): Promise<UserState> {
    return this.buildUserState(userId);
  }

  /** 已用流量：flow 表汇总与 available_traffic.consumptionflow 取较大值 */
  private async getTotalUsedFlow(
    userId: string,
    availableTraffic: AvailableTraffic | null,
  ): Promise<number> {
    const now = new Date();
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const from = `${yearStart.getFullYear()}-01-01`;
    const to = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const flowFromTable = await this.flowManager.getSumFlow(userId, from, to);
    const consumptionflow = availableTraffic?.consumptionflow ?? 0;
    return Math.max(flowFromTable, consumptionflow);
  }

  private resolveLegacyResourceItemState(
    userState: UserState,
    resourceCode: ResourceCodeConst,
  ): ResourceItemState {
    const legacyAvailable = this.getLegacyAvailable(userState, resourceCode);
    const legacyState = new ResourceItemState(userState.getUserId());
    legacyState.setAmount(0);
    legacyState.setRealTimeTotalAvailable(legacyAvailable);
    legacyState.setSnapshotTotalAvailable(legacyAvailable);
    legacyState.setDisplayDetail({
      totalAvailable: legacyAvailable,
      periodAvailable: 0,
      tempAvailable: 0,
      permanentAvailable: 0,
    });
    legacyState.setGrayUser(false);
    legacyState.setTotal(this.getLegacyTotal(userState, resourceCode));
    legacyState.setPackageExpireDate(userState.getExpirationTime());
    this.determineState(legacyState);
    return legacyState;
  }

  private getLegacyAvailable(
    userState: UserState,
    resourceCode: ResourceCodeConst,
  ): number {
    switch (resourceCode) {
      case ResourceCodeConst.SPACE:
        return Math.max(
          userState.getTotalSpace() - userState.getUsedSpace(),
          0,
        );
      case ResourceCodeConst.TRAFFIC:
        return Math.max(userState.getTotalFlow() - userState.getUsedFlow(), 0);
      default:
        return 0;
    }
  }

  private getLegacyTotal(
    userState: UserState,
    resourceCode: ResourceCodeConst,
  ): number {
    switch (resourceCode) {
      case ResourceCodeConst.SPACE:
        return userState.getTotalSpace();
      case ResourceCodeConst.TRAFFIC:
        return userState.getTotalFlow();
      default:
        return 0;
    }
  }

  private determineState(state: ResourceItemState): void {
    state.setState(1);
    const exp = state.getPackageExpireDate();
    const isExpired = !!exp && exp < new Date();
    if (isExpired) {
      state.setState(0);
      state.setNoAmountAndServiceExpired(true);
    }
    const realTimeAvailable = state.getRealTimeTotalAvailable();
    if (realTimeAvailable <= 0) {
      state.setState(0);
      state.setNoAmountAndOutOfAvailable(true);
    }
    state.setDisplayTotalAvailable(state.getRealTimeTotalAvailable());
  }

  async delZeroTrafficUserCdnCache() {
    await this.redis.zremrangebyscore(
      MATERIAL_REQUEST_USER_ID_SET,
      0,
      Date.now() - 30 * ONE_DAY_MS,
    );
    const newlyZeroUserIds: string[] = [];
    await pipeline(
      this.redis.zscanStream(MATERIAL_REQUEST_USER_ID_SET, { count: 20 }),
      new Transform({
        objectMode: true,
        transform: (
          userIds: string[],
          _encoding: BufferEncoding,
          callback: (error?: Error | null) => void,
        ) => {
          void (async () => {
            try {
              if (userIds.length === 0) {
                return;
              }
              await Promise.all(
                userIds.map(async (userId) => {
                  const isAvailable =
                    await this.isFlowAvailableByUserId(userId);
                  if (!isAvailable) {
                    newlyZeroUserIds.push(userId);
                  }
                }),
              );
            } catch (error) {
              workerLogger.error({
                type: 'delZeroTrafficUserCdnCache',
                error: error as Error,
              });
            } finally {
              callback();
            }
          })();
        },
      }),
    );
    if (newlyZeroUserIds.length > 0) {
      await this.redis.zrem(MATERIAL_REQUEST_USER_ID_SET, ...newlyZeroUserIds);
    }
    return newlyZeroUserIds;
  }

  async countVideoPool(userid: string) {
    const videoPoolRepository = VideoPoolEntityFactory.getRepository(userid);
    return await videoPoolRepository.count({
      where: { userid },
    });
  }

  /**
   * 未删除视频占用的源文件大小。素材库占用仍走 spacestat；
   * 视频上传未写入 spacestat，因此这里按 video_pool.size 实时汇总。
   */
  async sumActiveVideoSize(userId: string): Promise<number> {
    try {
      const videoPoolRepository = VideoPoolEntityFactory.getRepository(userId);
      const result = await videoPoolRepository
        .createQueryBuilder('video')
        .select('SUM(CAST(video.size AS UNSIGNED))', 'sumSize')
        .where('video.userid = :userId', { userId })
        .andWhere('video.status NOT IN (:...excluded)', {
          excluded: STORAGE_EXCLUDED_VIDEO_STATUSES,
        })
        .getRawOne<{ sumSize: string | number | null }>();
      return Number(result?.sumSize) || 0;
    } catch (error) {
      workerLogger.error({
        type: 'sumActiveVideoSize',
        userId,
        error: error as Error,
      });
      return 0;
    }
  }
}
