import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('album', { database: apollo.getPrimaryMysqlDatabase() })
@Index('idx_userId', ['userId'])
@Index('idx_status', ['status'])
@Index('idx_createdTime', ['createdTime'])
export class Album {
  @PrimaryColumn({
    name: 'albumId',
    type: 'varchar',
    length: 50,
    comment: '专辑ID',
    collation: 'utf8mb4_unicode_ci',
    nullable: false,
  })
  albumId: string;

  @Column({
    name: 'userId',
    type: 'varchar',
    length: 50,
    nullable: false,
    comment: '用户ID',
    collation: 'utf8mb4_unicode_ci',
  })
  userId: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 100,
    nullable: false,
    comment: '专辑标题',
    collation: 'utf8mb4_unicode_ci',
  })
  title: string;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 32,
    nullable: true,
    default: 'Y',
    comment: '专辑状态，Y表示正常',
    collation: 'utf8mb4_unicode_ci',
  })
  status: string | null;

  @Column({
    name: 'ext',
    type: 'longtext',
    nullable: true,
    comment: '扩展字段',
    collation: 'utf8mb4_unicode_ci',
  })
  ext: string | null;

  @CreateDateColumn({
    name: 'createdTime',
    type: 'datetime',
    nullable: true,
    comment: '创建时间',
  })
  createdTime: Date | null;

  @UpdateDateColumn({
    name: 'lastModified',
    type: 'datetime',
    nullable: true,
    comment: '更新时间',
  })
  lastModified: Date | null;
}
