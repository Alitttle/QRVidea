import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  Relation,
  Unique,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { VideoColumn } from './video-column.entity';
import { VTag } from '../../viewer/entity/vtag.entity';
import { AccessPermissionType } from '../enums/access-permission-type.enum';

export { AccessPermissionType };

/**
 * 专栏观看权限表
 * 用于配置哪些观众可以订阅特定的专栏
 */
@Entity('video_column_access_permission', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '专栏观看权限表',
})
@Index('idx_column_type', ['columnId', 'type'])
@Index('idx_column_value', ['columnId', 'value'])
@Unique(['columnId', 'type', 'value'])
export class VideoColumnAccessPermission {
  @PrimaryGeneratedColumn({ comment: '权限ID' })
  id: number;

  @Column({
    name: 'columnId',
    type: 'int',
    nullable: false,
    comment: '专栏ID',
  })
  columnId: number;

  @ManyToOne(() => VideoColumn, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'columnId' })
  videoColumn: Relation<VideoColumn>;

  @Column({
    name: 'type',
    type: 'varchar',
    length: 20,
    nullable: false,
    comment: '权限类型：phone-手机号码，tag-标签，viewer_id-观众ID',
  })
  type: AccessPermissionType;

  @Column({
    name: 'value',
    type: 'varchar',
    length: 255,
    nullable: false,
    comment: '权限值（手机号码、标签ID或观众ID）',
  })
  value: string;

  // value 同时存手机号、标签 ID、观众 ID。只在 type=tag 时才对得上 vtag，
  // 不能建外键。本地 synchronize 一旦建成外键，指定观众会被 INSERT IGNORE 丢掉，
  // TypeORM 随后报 Cannot update entity because entity id is not set。
  @ManyToOne(() => VTag, {
    nullable: true,
    createForeignKeyConstraints: false,
  })
  @JoinColumn({ name: 'value', referencedColumnName: 'id' })
  vtag: Relation<VTag>;

  @Column({
    name: 'userId',
    type: 'varchar',
    length: 36,
    nullable: false,
    comment: '用户ID',
  })
  userId: string;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '创建时间',
  })
  created_at: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
    comment: '更新时间',
  })
  updated_at: Date;
}
