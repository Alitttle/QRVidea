import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Relation,
  Unique,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { Viewer } from './viewer.entity';
import { VideoSetting } from '../../video/entity/video_setting.entity';

@Entity('viewer_video_like', { database: apollo.getCuplayerMysqlDatabase() })
@Unique('uk_viewer_video', ['viewer_id', 'video_pool_id'])
@Index('idx_viewer_id', ['viewer_id'])
@Index('idx_video_pool_id', ['video_pool_id'])
export class ViewerVideoLike {
  @PrimaryGeneratedColumn('uuid', {
    name: 'id',
    comment: '主键ID',
  })
  id: string;

  @Column({
    name: 'viewer_id',
    type: 'varchar',
    length: 36,
    nullable: false,
    comment: '观众ID',
  })
  viewer_id: string;

  @Column({
    name: 'video_pool_id',
    type: 'varchar',
    length: 32,
    nullable: false,
    comment: '视频ID(video_setting.video_pool_id)',
    collation: 'utf8mb4_unicode_ci',
  })
  video_pool_id: string;

  @Column({
    name: 'like_count',
    type: 'int',
    unsigned: true,
    default: 1,
    comment: '该观众对该视频的点赞次数（可多次点赞累加）',
  })
  like_count: number;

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

  @ManyToOne(() => Viewer, (viewer) => viewer.viewerVideoLikes, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'viewer_id', referencedColumnName: 'id' })
  viewer: Relation<Viewer>;

  @ManyToOne(() => VideoSetting, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'video_pool_id', referencedColumnName: 'video_pool_id' })
  videoSetting: Relation<VideoSetting>;
}
