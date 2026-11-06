import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import apollo from '../../../config/runtime-settings';

export enum SuperAuditSyncStatus {
  SUCCESS = 'success',
  FAILED = 'failed',
  RUNNING = 'running',
}

@Entity('super_audit_sync_meta', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '超管审计同步元数据',
})
export class SuperAuditSyncMeta {
  @PrimaryColumn({
    name: 'id',
    type: 'tinyint',
    width: 1,
    default: 1,
    comment: '固定单行主键',
  })
  id: number;

  @Column({
    name: 'last_success_at',
    type: 'datetime',
    nullable: true,
    comment: '最近一次成功时间',
  })
  lastSuccessAt?: Date | null;

  @Column({
    name: 'last_attempt_at',
    type: 'datetime',
    nullable: true,
    comment: '最近一次尝试时间',
  })
  lastAttemptAt?: Date | null;

  @Column({
    name: 'last_status',
    type: 'varchar',
    length: 16,
    nullable: false,
    default: SuperAuditSyncStatus.SUCCESS,
    comment: '最近一次同步状态',
  })
  lastStatus: SuperAuditSyncStatus;

  @Column({
    name: 'last_error',
    type: 'text',
    nullable: true,
    comment: '最近一次错误信息',
  })
  lastError?: string | null;

  @Column({
    name: 'alert_count',
    type: 'int',
    nullable: false,
    default: 0,
    comment: '最近批次告警数量',
  })
  alertCount: number;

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
