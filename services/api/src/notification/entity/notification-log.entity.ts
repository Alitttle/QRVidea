import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import apollo from '../../config/runtime-settings';

/** 提醒类型（D9 第 6 条 + 空间预警） */
export type NotificationLogType =
  | 'expire_30'
  | 'expire_15'
  | 'expire_7'
  | 'flow_80'
  | 'flow_95'
  | 'space_80'
  | 'space_95';

/**
 * 发送/跳过结果（D9 第 5/6 条、D12、D20）。
 *
 * D20 单阶段（03:00 扫完直接发）→ **没有 `pending` 中间态**：命中即发，一行就是一个终态。
 */
export type NotificationLogStatus =
  | 'sent'
  | 'failed_no_quota'
  | 'failed_other'
  | 'skipped_no_openid'
  | 'skipped_pending_package'
  /** 命中了，但 Apollo `notification.applet.templateId` 未配置 → 只记录不调微信（D20） */
  | 'skipped_no_template';

/**
 * 客户提醒发送记录表（cuplayer 库，D9 第 6 条）。
 *
 * 唯一键 `(userid, type, trigger_date)` → 幂等：同一账号、同一提醒类型、同一天只处理一次
 * （重复执行任务时 1062 静默跳过）。
 * 这张表同时回答「为什么没收到提醒」：skipped_* / failed_* 都会留痕（含微信 errcode）。
 *
 * D20 单阶段：03:00 一个 cron 里「扫描 → 判定 → 命中即发 → 写终态」，
 * 所以**没有** `pending` 状态、也**没有** `payload` 快照列（同一次执行内内存里就有数据）。
 * `updated_at` 保留（排查用，无害）。
 *
 * 建表 SQL：`db/notification-log.sql`
 */
@Entity('notification_log', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '客户提醒（到期/流量）发送记录',
})
@Unique('uk_notification_log_user_type_date', ['userid', 'type', 'triggerDate'])
@Index('idx_notification_log_trigger_date', ['triggerDate'])
export class NotificationLog {
  @PrimaryGeneratedColumn({ type: 'bigint', name: 'id' })
  id: string;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    comment: '酷播云主账号 id（cuplayer 库 user.userId）',
    collation: 'utf8_unicode_ci',
  })
  userid: string;

  @Column({
    name: 'type',
    type: 'varchar',
    length: 20,
    comment:
      '提醒类型：expire_30/expire_15/expire_7/flow_80/flow_95/space_80/space_95',
  })
  type: NotificationLogType;

  @Column({
    name: 'trigger_date',
    type: 'date',
    comment: '触发日（Asia/Shanghai），幂等键的一部分',
  })
  triggerDate: string;

  @Column({
    name: 'channel',
    type: 'varchar',
    length: 32,
    comment: '发送渠道，本期固定 applet_subscribe',
  })
  channel: string;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 32,
    comment:
      '结果：sent/failed_no_quota/failed_other/skipped_no_openid/skipped_pending_package/skipped_no_template',
  })
  status: NotificationLogStatus;

  @Column({
    name: 'wx_errcode',
    type: 'int',
    nullable: true,
    comment:
      '微信返回码（43101=无配额/用户拒绝，20004=主开关关闭），未发送时为 NULL',
  })
  wxErrcode?: number | null;

  @Column({
    name: 'detail',
    type: 'varchar',
    length: 512,
    nullable: true,
    comment: '补充说明（errmsg 等，不含 openId / 手机号）',
    collation: 'utf8_unicode_ci',
  })
  detail?: string | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    comment: '创建时间（= 03:00 扫描并发送后写入的时间）',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'datetime',
    comment: '最后更新时间（单阶段下与 created_at 基本相同，保留供排查）',
  })
  updatedAt: Date;
}
