import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  SuperAuditAlert,
  SuperAuditAlertLevel,
  SuperAuditAlertStatus,
} from '../entities/super-audit-alert.entity';
import {
  SuperAuditSyncMeta,
  SuperAuditSyncStatus,
} from '../entities/super-audit-sync-meta.entity';
import { PlatformAuditListQueryDto } from '../dto/platform-query.dto';
import { PlatformAccountService } from './platform-account.service';
import { PlatformAccountSnapshotQueryDto } from '../dto/platform-account.dto';
import { HealthRuleSeverity } from './health-rule.types';

const META_ID = 1;
const BIG_PAGE_SIZE = 5000;

@Injectable()
export class PlatformAuditService {
  constructor(
    @InjectRepository(SuperAuditAlert, 'default')
    private readonly alertRepository: Repository<SuperAuditAlert>,
    @InjectRepository(SuperAuditSyncMeta, 'default')
    private readonly syncMetaRepository: Repository<SuperAuditSyncMeta>,
    private readonly platformAccountService: PlatformAccountService,
  ) {}

  async listAlerts(query: PlatformAuditListQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    try {
      const where = query.status ? { status: query.status } : {};
      const [list, total] = await this.alertRepository.findAndCount({
        where,
        order: { updatedAt: 'DESC', id: 'DESC' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
      const syncMeta = await this.getSyncMeta();

      return {
        page,
        pageSize,
        total,
        list,
        syncMeta: {
          lastAttemptAt: syncMeta.lastAttemptAt ?? null,
          lastSuccessAt: syncMeta.lastSuccessAt ?? null,
          lastStatus: syncMeta.lastStatus,
          lastError: syncMeta.lastError ?? null,
          alertCount: syncMeta.alertCount,
          dataUpdatedAt: syncMeta.lastSuccessAt ?? null,
        },
      };
    } catch (error) {
      if (this.isTableMissing(error)) {
        return {
          page,
          pageSize,
          total: 0,
          list: [],
          syncMeta: {
            lastAttemptAt: null,
            lastSuccessAt: null,
            lastStatus: SuperAuditSyncStatus.FAILED,
            lastError: 'super_audit_alert / super_audit_sync_meta 表未初始化',
            alertCount: 0,
            dataUpdatedAt: null,
          },
        };
      }
      throw error;
    }
  }

  async updateAlertStatus(id: number, status: SuperAuditAlertStatus) {
    await this.alertRepository.update({ id }, { status });
    return this.alertRepository.findOne({ where: { id } });
  }

  async syncDailyAlerts(): Promise<void> {
    const now = new Date();
    await this.upsertSyncMeta({
      lastAttemptAt: now,
      lastStatus: SuperAuditSyncStatus.RUNNING,
      lastError: null,
    });

    try {
      const accountPage = await this.platformAccountService.listAccounts({
        page: 1,
        pageSize: BIG_PAGE_SIZE,
      });

      const candidates = accountPage.list.filter(
        (item) =>
          item.health === HealthRuleSeverity.BAD ||
          (item.daysUntilExpire ?? 9999) <= 3,
      );

      const batchDate = this.toBatchDate(now);
      const entities = candidates.map((item) =>
        this.alertRepository.create({
          userid: item.userid,
          level:
            item.health === HealthRuleSeverity.BAD
              ? SuperAuditAlertLevel.HIGH
              : SuperAuditAlertLevel.MEDIUM,
          title:
            item.health === HealthRuleSeverity.BAD
              ? '资源健康异常'
              : '套餐临期告警',
          reason: item.advice,
          action: '请联系客户并推进处理',
          status: SuperAuditAlertStatus.PENDING,
          sourceRule:
            item.health === HealthRuleSeverity.BAD
              ? 'health_bad'
              : 'expire_soon',
          dedupeKey: `${item.health}_${batchDate}`,
          syncBatchDate: new Date(batchDate),
        }),
      );

      if (entities.length > 0) {
        await this.alertRepository
          .createQueryBuilder()
          .insert()
          .values(entities)
          .orIgnore()
          .execute();
      }

      await this.upsertSyncMeta({
        lastAttemptAt: now,
        lastSuccessAt: now,
        lastStatus: SuperAuditSyncStatus.SUCCESS,
        lastError: null,
        alertCount: entities.length,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown error';
      await this.upsertSyncMeta({
        lastAttemptAt: now,
        lastStatus: SuperAuditSyncStatus.FAILED,
        lastError: message.slice(0, 2000),
      });
      throw error;
    }
  }

  private async getSyncMeta(): Promise<SuperAuditSyncMeta> {
    const meta = await this.syncMetaRepository.findOne({
      where: { id: META_ID },
    });
    if (meta) {
      return meta;
    }
    const created = this.syncMetaRepository.create({
      id: META_ID,
      lastStatus: SuperAuditSyncStatus.SUCCESS,
      alertCount: 0,
    });
    return this.syncMetaRepository.save(created);
  }

  private async upsertSyncMeta(
    partial: Partial<SuperAuditSyncMeta>,
  ): Promise<void> {
    const current = await this.getSyncMeta();
    await this.syncMetaRepository.save({ ...current, ...partial, id: META_ID });
  }

  private toBatchDate(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private isTableMissing(error: unknown): boolean {
    if (!error || typeof error !== 'object') {
      return false;
    }
    return (error as { code?: string }).code === 'ER_NO_SUCH_TABLE';
  }
}
