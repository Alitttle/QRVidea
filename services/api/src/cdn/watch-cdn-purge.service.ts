import { Injectable } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { In, Repository } from 'typeorm';
import config, { env } from '../config';
import { outputLogger } from '../common/initLogger';
import { EO_WATCH_PURGE_QUEUE } from '../common/redisStaticVal';
import { CustomDomain } from '../custom-domain/entity/custom-domain.entity';
import { CustomDomainStatus } from '../custom-domain/enum/custom-domain-status.enum';
import {
  EoClientService,
  EoPurgeTaskType,
} from '../custom-domain/eo/eo-client.service';
import { EoConfigService } from '../custom-domain/eo/eo-config.service';
import { CdnService } from './cdn.service';

export interface WatchColumnPurgeEntry {
  rid: string;
  userId: string;
}

export interface WatchCustomPagePurgeEntry {
  userId: string;
  materialPath: string;
}

export interface WatchMaterialPurgeEntry {
  materialId: string;
  /**
   * 素材归属账号 = `material.userid`（ccUserId）。
   * 服务内部映射为 unionid 后再用于 EO 目录刷新（`custom_domain.user_id` 存 unionid）。
   */
  ccUserId: string;
}

export type EoWatchPurgeQueueItem =
  | { kind: 'column'; userId: string; rid: string }
  | { kind: 'custom_page'; userId: string; materialPath: string }
  | { kind: 'material'; userId: string; materialId: string };

/** 一批同 Type 的 EO 清除目标（不同 Type 不能混在同一个 CreatePurgeTask 请求里） */
export interface EoPurgeTargetGroup {
  type: EoPurgeTaskType;
  targets: string[];
}

/** 单条队列项解析出的 EO 目标（含 Type，用于把提交结果归属回原始 payload） */
interface EoPurgeTargetsByItem {
  type: EoPurgeTaskType;
  targets: string[];
}

/** `resolveEoTargets` 的解析结果：待提交的按 Type 分组 + 每个队列项 key 对应的目标 */
interface ResolvedEoPurgeTargets {
  groups: EoPurgeTargetGroup[];
  targetsByItemKey: Map<string, EoPurgeTargetsByItem>;
}

/** 单次 CreatePurgeTask Targets 数量（对齐 EO 目录刷新建议批量） */
const MAX_TARGETS_PER_REQUEST = 10;
/** 每秒 flush 最多发起的 CreatePurgeTask 请求数（对齐 EO API 20 次/秒限制） */
const MAX_REQUESTS_PER_FLUSH = 20;
/** 每次 flush 最多处理的队列条目数（10 targets × 20 次请求） */
const MAX_QUEUE_ITEMS_PER_FLUSH =
  MAX_TARGETS_PER_REQUEST * MAX_REQUESTS_PER_FLUSH;
export function buildCustomPageWatchEoPrefix(
  aliasName: string,
  materialUrlOrPath: string,
): string | null {
  let pathname: string;
  try {
    pathname = new URL(materialUrlOrPath).pathname;
  } catch {
    pathname = materialUrlOrPath.startsWith('/')
      ? materialUrlOrPath
      : `/${materialUrlOrPath}`;
  }

  const normalized = pathname.replace(/\/+$/, '');
  const directory = normalized.replace(/\/[^/]+$/, '');
  if (!directory) {
    return null;
  }

  return `https://${aliasName}/custom-page${directory}/`;
}

/** 将 material 上的发布路径映射为 cuplayer-watch 域名下的自定义页 URL */
export function buildCustomPageWatchUrl(
  materialUrlOrPath: string,
): string | null {
  let pathname: string;
  try {
    pathname = new URL(materialUrlOrPath).pathname;
  } catch {
    pathname = materialUrlOrPath.startsWith('/')
      ? materialUrlOrPath
      : `/${materialUrlOrPath}`;
  }

  const normalized = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  if (!normalized) {
    return null;
  }

  const watchDomain = (config.watchDomain || '').replace(/\/$/, '');
  if (!watchDomain) {
    return null;
  }

  return `${watchDomain}/custom-page/${normalized}`;
}

/** 将素材映射为 cuplayer-watch 域名下的素材预览页 URL（平台默认观看域） */
export function buildMaterialWatchUrl(materialId: string): string | null {
  const id = String(materialId || '').trim();
  if (!id) {
    return null;
  }
  const watchDomain = (config.watchDomain || '').replace(/\/$/, '');
  if (!watchDomain) {
    return null;
  }
  return `${watchDomain}/material/${encodeURIComponent(id)}`;
}

/**
 * 将素材映射为自定义域名下素材预览页的 EO 精确刷新 URL。
 *
 * 素材预览页是 cuplayer-watch 的 SSR 页面（`nuxt.config.ts` 对 `/material/**` 配 `ssr: true` /
 * `prerender: false`），实际 URL 就是 `/material/{id}`，既不是目录式产物也不带结尾 `/`，
 * 因此只能用 `purge_url` 精确刷，`purge_prefix`（不论前缀带不带 `/`）命中不了。
 *
 * 只刷一条 URL：`?entry=qrcode` 仅作来源统计，不参与缓存键（Operator 裁决，R-F1 修订）。
 * 返回数组形态只为与调用方/类型保持一致，长度恒为 1。
 */
export function buildMaterialWatchEoUrls(
  aliasName: string,
  materialId: string,
): string[] {
  const id = String(materialId || '').trim();
  if (!id) {
    return [];
  }
  const url = `https://${aliasName}/material/${encodeURIComponent(id)}`;
  return [url];
}

@Injectable()
export class WatchCdnPurgeService {
  constructor(
    private readonly cdnService: CdnService,
    private readonly eoClient: EoClientService,
    private readonly eoConfigService: EoConfigService,
    @InjectRepository(CustomDomain, 'polyv')
    private readonly customDomainRepository: Repository<CustomDomain>,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async purgeColumnPages(columns: WatchColumnPurgeEntry[]): Promise<void> {
    if (!columns.length || !['production', 'preRelease'].includes(env)) {
      return;
    }

    const uniqueRids = Array.from(new Set(columns.map((item) => item.rid)));
    await this.cdnService.del(
      uniqueRids.map((rid) => `${config.watchDomain}/column/${rid}`),
    );
    await this.purgeEoColumnPages(columns);
  }

  async purgeCustomPages(pages: WatchCustomPagePurgeEntry[]): Promise<void> {
    if (!pages.length || !['production', 'preRelease'].includes(env)) {
      return;
    }

    const watchUrls = Array.from(
      new Set(
        pages
          .map(({ materialPath }) => buildCustomPageWatchUrl(materialPath))
          .filter((url): url is string => Boolean(url)),
      ),
    );
    if (watchUrls.length > 0) {
      await this.cdnService.del(watchUrls);
    }

    await this.purgeEoCustomPages(pages);
  }

  /**
   * 清除素材预览页（`/material/:id`）在 cuplayer-watch 上的 CDN 缓存。
   *
   * 使用场景：素材替换成功后（#23526）。预览页是可缓存的 HTML，页面上的文件名/大小来自素材表，
   * 只刷素材文件 CDN（MaterialCdnService）不会让页面上的信息变新。
   */
  async purgeMaterialPages(
    materials: WatchMaterialPurgeEntry[],
  ): Promise<void> {
    if (!materials.length || !['production', 'preRelease'].includes(env)) {
      return;
    }

    const materialIds = Array.from(
      new Set(
        materials
          .map(({ materialId }) => String(materialId || '').trim())
          .filter(Boolean),
      ),
    );
    if (materialIds.length === 0) {
      return;
    }

    // 平台默认域的 HTML 走网宿按 URL 刷新；只刷不带 query 的页面 URL
    // （`?entry=qrcode` 仅作来源统计，不参与缓存键，无需单独刷 —— Operator 裁决，R-F1 修订）
    const watchUrls = materialIds.flatMap((materialId) => {
      const url = buildMaterialWatchUrl(materialId);
      return url ? [url] : [];
    });
    if (watchUrls.length > 0) {
      await this.cdnService.del(watchUrls);
    }

    // 自定义域名走 EO 精确刷新。墨西哥 userId 即 custom_domain.user_id。
    const queueItems: EoWatchPurgeQueueItem[] = [];
    for (const { materialId, ccUserId } of materials) {
      const id = String(materialId || '').trim();
      if (!id || !ccUserId) {
        continue;
      }
      queueItems.push({ kind: 'material', userId: ccUserId, materialId: id });
    }
    await this.enqueueEoPurge(queueItems);
  }

  /**
   * 将 EO 清除任务写入 Redis 队列，由 worker 定时批量消费。
   */
  async enqueueEoPurge(items: EoWatchPurgeQueueItem[]): Promise<void> {
    if (!items.length || !['production', 'preRelease'].includes(env)) {
      return;
    }

    const payloads = items
      .map((item) => this.serializeQueueItem(item))
      .filter((item): item is string => Boolean(item));
    if (payloads.length === 0) {
      return;
    }

    await this.redis.rpush(EO_WATCH_PURGE_QUEUE, ...payloads);
  }

  /**
   * worker 定时调用：聚合并去重队列中的清除目标，合并为少量 EO CreatePurgeTask 请求。
   *
   * 只读 `lrange`，**不预先 `ltrim` 出队**：只有「其全部 target 都已成功提交」的原始 payload
   * 才会被逐条 `LREM <queue> 1 <payload>` 精确移除。预算不足 / EO 请求抛错 / 命中
   * `FailedList` 的项留在队列，下一秒 flush 重新读到 → 自动重试（R-N1）。
   */
  async flushEoPurgeQueue(): Promise<void> {
    const raw = await this.redis.lrange(
      EO_WATCH_PURGE_QUEUE,
      0,
      MAX_QUEUE_ITEMS_PER_FLUSH - 1,
    );
    if (raw.length === 0) {
      return;
    }

    const succeededPayloads = await this.submitQueuePurges(raw);
    for (const payload of succeededPayloads) {
      await this.redis.lrem(EO_WATCH_PURGE_QUEUE, 1, payload);
    }
  }

  private async purgeEoColumnPages(
    columns: WatchColumnPurgeEntry[],
  ): Promise<void> {
    await this.enqueueEoPurge(
      columns.map(({ rid, userId }) => ({ kind: 'column', userId, rid })),
    );
  }

  private async purgeEoCustomPages(
    pages: WatchCustomPagePurgeEntry[],
  ): Promise<void> {
    await this.enqueueEoPurge(
      pages.map(({ userId, materialPath }) => ({
        kind: 'custom_page',
        userId,
        materialPath,
      })),
    );
  }

  /** 序列化队列项为 JSON payload */
  private serializeQueueItem(item: EoWatchPurgeQueueItem): string | null {
    const payload: Record<string, string> = {};

    if (item.kind === 'column') {
      const rid = item.rid?.trim();
      const userId = item.userId?.trim();
      if (!rid || !userId) {
        return null;
      }
      payload.kind = 'column';
      payload.userId = userId;
      payload.rid = rid;
    } else if (item.kind === 'material') {
      const materialId = item.materialId?.trim();
      const userId = item.userId?.trim();
      if (!materialId || !userId) {
        return null;
      }
      payload.kind = 'material';
      payload.userId = userId;
      payload.materialId = materialId;
    } else {
      const materialPath = item.materialPath?.trim();
      const userId = item.userId?.trim();
      if (!materialPath || !userId) {
        return null;
      }
      payload.kind = 'custom_page';
      payload.userId = userId;
      payload.materialPath = materialPath;
    }

    return JSON.stringify(payload);
  }

  /**
   * 逐条解析原始 payload（不做 `Map` 去重，保证 raw ↔ item 一一对应）并提交 EO 清除。
   *
   * 目标去重交给 `resolveEoTargets` 的 `Set`；同 payload 重复入队时各删一个。
   *
   * @returns 其**全部 target 都已成功提交**的原始 payload 列表；预算不足 / 批次抛错 /
   *          命中 `FailedList` 的项不返回（留在队列等下轮重试）。无法解析的 payload
   *          没有 target，按「无目标即无需刷新」出队，避免坏数据永久堵队列。
   */
  private async submitQueuePurges(raw: string[]): Promise<string[]> {
    const parsedEntries: Array<{
      raw: string;
      item: EoWatchPurgeQueueItem | null;
    }> = raw.map((payload) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(payload);
      } catch {
        return { raw: payload, item: null };
      }
      return { raw: payload, item: this.toQueueItem(parsed) };
    });

    const { groups, targetsByItemKey } = await this.resolveEoTargets(
      parsedEntries
        .map((entry) => entry.item)
        .filter((item): item is EoWatchPurgeQueueItem => item !== null),
    );
    const submittedTargets = await this.submitEoPurgeTargets(groups);

    const succeeded: string[] = [];
    for (const { raw: payload, item } of parsedEntries) {
      if (!item) {
        succeeded.push(payload);
        continue;
      }
      const resolved = targetsByItemKey.get(this.buildQueueItemKey(item));
      if (!resolved || resolved.targets.length === 0) {
        // 无可提交目标（如账号未启用自定义域名 / 解析不到 alias）：沿用原行为出队
        succeeded.push(payload);
        continue;
      }
      const allSubmitted = resolved.targets.every((target) =>
        submittedTargets.has(`${resolved.type}\u0000${target}`),
      );
      if (allSubmitted) {
        succeeded.push(payload);
      }
    }
    return succeeded;
  }

  private toQueueItem(parsed: unknown): EoWatchPurgeQueueItem | null {
    if (typeof parsed !== 'object' || parsed === null || !('kind' in parsed)) {
      return null;
    }

    const record = parsed as Record<string, unknown>;

    if (record.kind === 'column') {
      const rid = this.readQueueString(record.rid);
      const userId = this.readQueueString(record.userId);
      if (!rid || !userId) {
        return null;
      }
      return { kind: 'column', userId, rid };
    }

    if (record.kind === 'custom_page') {
      const materialPath = this.readQueueString(record.materialPath);
      const userId = this.readQueueString(record.userId);
      if (!materialPath || !userId) {
        return null;
      }
      return { kind: 'custom_page', userId, materialPath };
    }

    if (record.kind === 'material') {
      const materialId = this.readQueueString(record.materialId);
      const userId = this.readQueueString(record.userId);
      if (!materialId || !userId) {
        return null;
      }
      return { kind: 'material', userId, materialId };
    }

    return null;
  }

  private buildQueueItemKey(item: EoWatchPurgeQueueItem): string {
    if (item.kind === 'column') {
      return `column:${item.userId}:${item.rid}`;
    }
    if (item.kind === 'material') {
      return `material:${item.userId}:${item.materialId}`;
    }
    return `custom_page:${item.userId}:${item.materialPath}`;
  }

  private readQueueString(value: unknown): string {
    return typeof value === 'string' ? value.trim() : '';
  }

  /**
   * 将队列项解析为 EO 清除目标，按 Type 分组（不同 Type 不能混批）：
   * - 目录式产物（专栏 / 自定义页，预渲染）用 `purge_prefix`；
   * - SSR 的素材预览页用 `purge_url` 精确刷。
   */
  private async resolveEoTargets(
    items: EoWatchPurgeQueueItem[],
  ): Promise<ResolvedEoPurgeTargets> {
    const prefixTargets = new Set<string>();
    const urlTargets = new Set<string>();
    const targetsByItemKey = new Map<string, EoPurgeTargetsByItem>();

    const collect = (
      resolved: Map<string, string[]>,
      groupTargets: Set<string>,
      type: EoPurgeTaskType,
    ) => {
      for (const [key, targets] of resolved) {
        for (const target of targets) {
          groupTargets.add(target);
        }
        targetsByItemKey.set(key, { type, targets });
      }
    };

    const columnItems = items.filter(
      (item): item is Extract<EoWatchPurgeQueueItem, { kind: 'column' }> =>
        item.kind === 'column',
    );
    const customPageItems = items.filter(
      (item): item is Extract<EoWatchPurgeQueueItem, { kind: 'custom_page' }> =>
        item.kind === 'custom_page',
    );
    const materialItems = items.filter(
      (item): item is Extract<EoWatchPurgeQueueItem, { kind: 'material' }> =>
        item.kind === 'material',
    );

    if (columnItems.length > 0) {
      const resolved = await this.buildEoTargetsByEntryKey(
        columnItems.map((item) => ({
          key: this.buildQueueItemKey(item),
          userId: item.userId,
          targets: (aliasName: string) => [
            `https://${aliasName}/column/${item.rid}/`,
          ],
        })),
      );
      collect(resolved, prefixTargets, 'purge_prefix');
    }

    if (customPageItems.length > 0) {
      const resolved = await this.buildEoTargetsByEntryKey(
        customPageItems.map((item) => ({
          key: this.buildQueueItemKey(item),
          userId: item.userId,
          targets: (aliasName: string) => {
            const prefix = buildCustomPageWatchEoPrefix(
              aliasName,
              item.materialPath,
            );
            return prefix ? [prefix] : [];
          },
        })),
      );
      collect(resolved, prefixTargets, 'purge_prefix');
    }

    if (materialItems.length > 0) {
      const resolved = await this.buildEoTargetsByEntryKey(
        materialItems.map((item) => ({
          key: this.buildQueueItemKey(item),
          userId: item.userId,
          targets: (aliasName: string) =>
            buildMaterialWatchEoUrls(aliasName, item.materialId),
        })),
      );
      collect(resolved, urlTargets, 'purge_url');
    }

    const groups: EoPurgeTargetGroup[] = [];
    if (prefixTargets.size > 0) {
      groups.push({ type: 'purge_prefix', targets: Array.from(prefixTargets) });
    }
    if (urlTargets.size > 0) {
      groups.push({ type: 'purge_url', targets: Array.from(urlTargets) });
    }
    return { groups, targetsByItemKey };
  }

  /** 按队列项 key 解析出各自的自定义域名 target（同账号复用 alias 查询） */
  private async buildEoTargetsByEntryKey(
    entries: Array<{
      key: string;
      userId: string;
      targets: (aliasName: string) => string[];
    }>,
  ): Promise<Map<string, string[]>> {
    const targetsByKey = new Map<string, string[]>();
    if (!entries.length || !this.eoConfigService.isZoneConfigured()) {
      return targetsByKey;
    }

    const userIds = Array.from(new Set(entries.map((item) => item.userId)));
    const enabledDomains = await this.customDomainRepository.find({
      where: {
        userId: In(userIds),
        status: CustomDomainStatus.ENABLED,
      },
      select: ['userId', 'aliasNameNormalized'],
    });
    if (enabledDomains.length === 0) {
      return targetsByKey;
    }

    const aliasByUserId = new Map(
      enabledDomains.map((item) => [item.userId, item.aliasNameNormalized]),
    );

    for (const { key, userId, targets } of entries) {
      const aliasName = aliasByUserId.get(userId);
      if (!aliasName) {
        continue;
      }
      const entryTargets = targetsByKey.get(key) || [];
      for (const target of targets(aliasName)) {
        if (target) {
          entryTargets.push(target);
        }
      }
      if (entryTargets.length > 0) {
        targetsByKey.set(key, entryTargets);
      }
    }

    return targetsByKey;
  }

  /**
   * 提交 EO 清除目标。
   *
   * @returns 已成功提交的 target 集合，key = `${type}\u0000${target}`：批次抛错 → 该批全部
   *          不算成功；`result.FailedList` 里出现的 target → 不算成功。
   */
  private async submitEoPurgeTargets(
    groups: EoPurgeTargetGroup[],
  ): Promise<Set<string>> {
    const submitted = new Set<string>();
    if (groups.length === 0 || !this.eoConfigService.isZoneConfigured()) {
      return submitted;
    }

    const { zoneId } = this.eoConfigService.getConfig();
    if (!zoneId) {
      return submitted;
    }

    // 每个请求只带一个 Type（purge_prefix / purge_url 不能混批）；
    // 每请求至多 MAX_TARGETS_PER_REQUEST 个 target，整轮 flush 至多 MAX_REQUESTS_PER_FLUSH 个请求
    let requestsSent = 0;
    for (const group of groups) {
      const limitedTargets = group.targets.slice(0, MAX_QUEUE_ITEMS_PER_FLUSH);
      for (
        let i = 0;
        i < limitedTargets.length && requestsSent < MAX_REQUESTS_PER_FLUSH;
        i += MAX_TARGETS_PER_REQUEST
      ) {
        const batch = limitedTargets.slice(i, i + MAX_TARGETS_PER_REQUEST);
        requestsSent += 1;
        try {
          const result = await this.eoClient.createPurgeTask({
            zoneId,
            type: group.type,
            method: 'delete',
            targets: batch,
          });
          const failedTargets = new Set(
            (result.FailedList ?? [])
              .map((item) => item?.Target)
              .filter((target): target is string => Boolean(target)),
          );
          for (const target of batch) {
            if (!failedTargets.has(target)) {
              submitted.add(`${group.type}\u0000${target}`);
            }
          }
          outputLogger.info({
            type: 'eoPurgeWatchCache',
            purgeType: group.type,
            targets: batch,
            jobId: result.JobId,
            failedList: result.FailedList,
          });
        } catch (error: unknown) {
          outputLogger.error({
            type: 'eoPurgeWatchCache',
            purgeType: group.type,
            targets: batch,
            error,
          });
        }
      }
    }
    return submitted;
  }
}
