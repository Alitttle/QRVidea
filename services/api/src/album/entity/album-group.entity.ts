import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import apollo from '../../config/runtime-settings';

@Entity('album_group', { database: apollo.getPrimaryMysqlDatabase() })
export class AlbumGroup {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'int',
    unsigned: true,
    comment: '自增的专辑目录ID',
  })
  id: number;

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
    name: 'albumId',
    type: 'varchar',
    length: 50,
    nullable: false,
    comment: '专辑ID',
    collation: 'utf8mb4_unicode_ci',
  })
  albumId: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 100,
    nullable: false,
    comment: '分组标题',
    collation: 'utf8mb4_unicode_ci',
  })
  title: string;

  @Column({
    name: 'videoCount',
    type: 'int',
    nullable: true,
    comment: '分组包含视频数量',
  })
  videoCount: number | null;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 32,
    nullable: true,
    comment: '分组状态，Y表示正常',
    collation: 'utf8mb4_unicode_ci',
  })
  status: string | null;

  @Column({
    name: 'rank',
    type: 'int',
    nullable: true,
    default: 0,
    comment: '专辑分组的排序值，值越大，越靠前',
  })
  rank: number | null;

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
