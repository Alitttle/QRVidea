import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import apollo from '../../../config/runtime-settings';

export enum SuperAuditAlertLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
}

export enum SuperAuditAlertStatus {
  PENDING = 'pending',
  FOLLOWING = 'following',
  RESOLVED = 'resolved',
}

@Entity('super_audit_alert', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '超管审计告警表',
})
@Index('idx_super_audit_alert_userid', ['userid'])
@Index('idx_super_audit_alert_status', ['status'])
@Index('idx_super_audit_alert_sync_batch_date', ['syncBatchDate'])
@Index('uniq_super_audit_alert_dedupe', ['sourceRule', 'userid', 'dedupeKey'], {
  unique: true,
})
export class SuperAuditAlert {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'bigint',
    comment: '主键ID',
  })
  id: number;

  @Column({
    name: 'userid',
    type: 'varchar',
    length: 50,
    nullable: false,
    comment: '账号ID',
  })
  userid: string;

  @Column({
    name: 'level',
    type: 'varchar',
    length: 16,
    nullable: false,
    default: SuperAuditAlertLevel.MEDIUM,
    comment: '告警级别',
  })
  level: SuperAuditAlertLevel;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 255,
    nullable: false,
    default: '',
    comment: '告警标题',
  })
  title: string;

  @Column({
    name: 'reason',
    type: 'text',
    nullable: true,
    comment: '触发原因',
  })
  reason?: string | null;

  @Column({
    name: 'action',
    type: 'text',
    nullable: true,
    comment: '建议动作',
  })
  action?: string | null;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 16,
    nullable: false,
    default: SuperAuditAlertStatus.PENDING,
    comment: '处理状态',
  })
  status: SuperAuditAlertStatus;

  @Column({
    name: 'source_rule',
    type: 'varchar',
    length: 64,
    nullable: false,
    default: '',
    comment: '规则标识',
  })
  sourceRule: string;

  @Column({
    name: 'dedupe_key',
    type: 'varchar',
    length: 128,
    nullable: false,
    default: '',
    comment: '幂等去重key',
  })
  dedupeKey: string;

  @Column({
    name: 'sync_batch_date',
    type: 'date',
    nullable: true,
    comment: '同步批次日期',
  })
  syncBatchDate?: Date | null;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
    comment: '更新时间',
  })
  updatedAt: Date;
}
