import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import {
  CustomDomainCertType,
  CustomDomainFailedStage,
  CustomDomainStatus,
} from '../enum/custom-domain-status.enum';

@Entity('custom_domain', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '自定义域名',
})
@Index('uk_custom_domain_alias', ['aliasNameNormalized'], { unique: true })
@Index('uk_custom_domain_user', ['userId'], { unique: true })
@Index('idx_custom_domain_status_next_sync', ['status', 'nextSyncAt'])
export class CustomDomain {
  @PrimaryGeneratedColumn({ type: 'bigint', name: 'id' })
  id: string;

  @Column({ name: 'user_id', type: 'varchar', length: 50 })
  userId: string;

  @Column({
    name: 'created_by_child_user_id',
    type: 'varchar',
    length: 50,
    nullable: true,
  })
  createdByChildUserId?: string | null;

  @Column({ name: 'alias_name', type: 'varchar', length: 255 })
  aliasName: string;

  @Column({ name: 'alias_name_normalized', type: 'varchar', length: 255 })
  aliasNameNormalized: string;

  @Column({ name: 'target_name', type: 'varchar', length: 255 })
  targetName: string;

  @Column({ name: 'status', type: 'varchar', length: 32 })
  status: CustomDomainStatus;

  @Column({
    name: 'cert_type',
    type: 'varchar',
    length: 16,
    default: CustomDomainCertType.PLATFORM,
  })
  certType: CustomDomainCertType;

  @Column({ name: 'cert_id', type: 'varchar', length: 64, nullable: true })
  certId?: string | null;

  @Column({ name: 'eo_zone_id', type: 'varchar', length: 64 })
  eoZoneId: string;

  @Column({ name: 'eo_created', type: 'boolean', default: false })
  eoCreated: boolean;

  @Column({ name: 'is_default', type: 'boolean', default: true })
  isDefault: boolean;

  @Column({
    name: 'failed_reason',
    type: 'varchar',
    length: 512,
    nullable: true,
  })
  failedReason?: string | null;

  @Column({
    name: 'failed_stage',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  failedStage?: CustomDomainFailedStage | null;

  @Column({ name: 'next_sync_at', type: 'datetime', nullable: true })
  nextSyncAt?: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
