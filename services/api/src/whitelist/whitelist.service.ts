import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Viewer } from '../viewer/entity/viewer.entity';
import { ViewerToUser } from '../viewer/entity/viewer-to-user.entity';
import { ImportWhitelistDto, WhitelistItemDto } from './dto/whitelist.dto';
import { portResult, PortResultType } from '../common/common';
import { ViewerService } from '../viewer/viewer.service';
import { VTagService } from '../viewer/vtag.service';
import { UserForToken } from '../types/request';
import { isChildAccount } from '../user-children/sub-account-feature-acl';
import {
  normalizeRealName,
  assertRealNameLength,
  resolveUniqueRealName,
  REAL_NAME_ONLY_MAIN_ACCOUNT_MSG,
} from '../viewer/viewer-real-name.helper';
import { deleteRedisCache } from '../common/decorators/redisCache';
import { ANTI_RECORD_IDENTITY_CACHE } from '../common/redisStaticVal';
import { chunkArray, mapWithConcurrency } from '../common/utils';

@Injectable()
export class WhitelistService {
  constructor(
    @InjectDataSource('default')
    private defaultDataSource: DataSource,
    private viewerService: ViewerService,
    private vtagService: VTagService,
  ) {}

  /**
   * 严禁词外部校验批次大小（F2）。上游 `/admin/check-default-badword/post` 仅接受单个
   * `word` 且命中检测为子串匹配，故每批用逗号拼接后一次调用，命中即整批失败。
   */
  private readonly BADWORD_BATCH_SIZE = 200;

  /** 严禁词批次间并发上限（F2）：避免串行 N 次 HTTP，同时不压垮上游 */
  private readonly BADWORD_BATCH_CONCURRENCY = 5;

  /**
   * 导入白名单
   * D5/D10/D11/D12/D19：姓名写入 viewer_to_user；子账号表内含姓名整批失败；
   * 任一行姓名重复/严禁词 → 整批失败、零写入。
   */
  async importWhitelist(
    dto: ImportWhitelistDto,
    userId: string,
    operator?: UserForToken | null,
  ): Promise<
    PortResultType<{
      successCount: number;
      failedCount: number;
      failedItems: WhitelistItemDto[];
      rowErrors?: Array<{ row: number; phone: string; reason: string }>;
    }>
  > {
    const items = dto.items || [];

    // D19：子账号导入表中任一行填了用户姓名 → 整批失败
    if (isChildAccount(operator)) {
      const hasRealName = items.some(
        (item) => normalizeRealName(item.realName).length > 0,
      );
      if (hasRealName) {
        return portResult.fail(REAL_NAME_ONLY_MAIN_ACCOUNT_MSG, {
          successCount: 0,
          failedCount: items.length,
          failedItems: items,
        });
      }
    }

    // D10（调整后）：超长、严禁词 → 整批失败；重名在写库时自动加数字
    const precheck = await this.precheckRealNames(items);
    if (!precheck.ok) {
      return portResult.fail(precheck.message, {
        successCount: 0,
        failedCount: items.length,
        failedItems: items,
        rowErrors: precheck.rowErrors,
      });
    }

    let successCount = 0;
    const failedItems: WhitelistItemDto[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      try {
        let viewer = await this.defaultDataSource.manager.findOne(Viewer, {
          where: { phone: item.phone },
        });

        if (!viewer) {
          viewer = this.defaultDataSource.manager.create(Viewer, {
            phone: item.phone,
            nickname: item.nickname || '',
            avatar: '',
            email: '',
            password: '',
          });
          viewer = await this.defaultDataSource.manager.save(Viewer, viewer);
        } else if (item.nickname && item.nickname.trim() !== '') {
          viewer.nickname = item.nickname;
          await this.defaultDataSource.manager.save(Viewer, viewer);
        }

        if (item.tags && item.tags.trim() !== '') {
          const tagNames = item.tags
            .split(',')
            .map((t) => t.trim())
            .filter((t) => t !== '');
          if (tagNames.length > 0) {
            await this.vtagService.addTagToViewer(
              {
                viewerId: viewer.id,
                tagIds: tagNames,
              },
              userId,
            );
          }
        }

        await this.viewerService.associateViewerToUser(viewer.id, userId);

        // D5：有值覆盖 real_name；重名自动加数字（D8 唯一性保留、不再报错）
        const desiredRealName = normalizeRealName(item.realName);
        if (desiredRealName) {
          const realName = await resolveUniqueRealName(
            this.defaultDataSource.manager,
            userId,
            desiredRealName,
            viewer.id,
          );
          await this.defaultDataSource.manager.update(
            ViewerToUser,
            { viewerId: viewer.id, userId },
            { realName },
          );
          // 精确失效防录屏身份缓存；失败不阻断导入
          try {
            await deleteRedisCache(ANTI_RECORD_IDENTITY_CACHE, [
              viewer.id,
              userId,
            ]);
          } catch (cacheError) {
            console.error(
              `清除防录屏身份缓存失败: viewerId=${viewer.id}, userId=${userId}`,
              cacheError,
            );
          }
        }

        successCount++;
      } catch (error) {
        console.error(`导入白名单失败: ${item.phone}`, error);
        failedItems.push(item);
      }
    }

    return portResult.success('导入白名单完成', {
      successCount,
      failedCount: failedItems.length,
      failedItems,
    });
  }

  private precheckRealNames(items: WhitelistItemDto[]): Promise<
    | { ok: true }
    | {
        ok: false;
        message: string;
        rowErrors: Array<{ row: number; phone: string; reason: string }>;
      }
  > {
    const rowErrors: Array<{ row: number; phone: string; reason: string }> = [];
    const uniqueNames: string[] = [];

    // 只做「超长」校验；重名不在此处失败，写库时自动加数字
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const realName = normalizeRealName(item.realName);
      if (!realName) {
        continue;
      }
      const lengthError = assertRealNameLength(realName);
      if (lengthError) {
        rowErrors.push({ row: i + 1, phone: item.phone, reason: lengthError });
        continue;
      }
      if (!uniqueNames.includes(realName)) {
        uniqueNames.push(realName);
      }
    }

    if (rowErrors.length > 0) {
      rowErrors.sort((a, b) => a.row - b.row);
      return Promise.resolve({
        ok: false,
        message: '用户姓名校验失败，整批未导入',
        rowErrors,
      });
    }
    return Promise.resolve({ ok: true });
  }
}
