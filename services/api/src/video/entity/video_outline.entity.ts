import {
  Column,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { VideoSetting } from './video_setting.entity';

@Entity('video_outline', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '视频章节大纲表',
})
@Index('idx_video_outline_srt_hash', ['srtHash'])
export class VideoOutline {
  @PrimaryGeneratedColumn({ comment: '自增主键' })
  id: number;

  @Column({
    name: 'video_pool_id',
    type: 'varchar',
    length: 32,
    unique: true,
    comment: '视频id',
    collation: 'utf8mb4_unicode_ci',
  })
  videoPoolId: string;

  @Column({
    name: 'user_id',
    type: 'varchar',
    length: 50,
    comment: '用户id',
    collation: 'utf8mb4_unicode_ci',
  })
  userId: string;

  @Column({
    name: 'srt_hash',
    type: 'varchar',
    length: 64,
    comment: '字幕内容hash',
    collation: 'utf8mb4_unicode_ci',
  })
  srtHash: string;

  @Column({
    name: 'srt_url',
    type: 'varchar',
    length: 1024,
    nullable: true,
    comment: '字幕地址',
    collation: 'utf8mb4_unicode_ci',
  })
  srtUrl?: string;

  @Column({
    name: 'status',
    type: 'varchar',
    length: 20,
    default: 'pending',
    comment: '状态 pending|processing|success|failed|waiting_srt',
    collation: 'utf8mb4_unicode_ci',
  })
  status: string;

  @Column({
    name: 'introduction',
    type: 'text',
    nullable: true,
    comment: '大纲简介',
  })
  introduction?: string;

  @Column({
    name: 'outline_json',
    type: 'longtext',
    nullable: true,
    comment: '大纲列表json',
  })
  outlineJson?: string;

  @Column({
    name: 'last_error',
    type: 'varchar',
    length: 500,
    nullable: true,
    comment: '最近错误',
    collation: 'utf8mb4_unicode_ci',
  })
  lastError?: string;

  @Column({
    name: 'task_id',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '大纲任务id',
    collation: 'utf8mb4_unicode_ci',
  })
  taskId?: string;

  @Column({
    name: 'created_at',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @Column({
    name: 'updated_at',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
    onUpdate: 'CURRENT_TIMESTAMP',
  })
  updatedAt: Date;

  @OneToOne(() => VideoSetting, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'video_pool_id', referencedColumnName: 'video_pool_id' })
  videoSetting: Relation<VideoSetting>;
}
