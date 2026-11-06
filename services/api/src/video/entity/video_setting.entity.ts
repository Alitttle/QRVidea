import {
  Entity,
  Column,
  PrimaryColumn,
  Index,
  ManyToOne,
  JoinColumn,
  Relation,
  PrimaryGeneratedColumn,
  OneToMany,
  Unique,
  OneToOne,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { User } from '../../user/entity/user.entity';
import { VideoColumn } from '../../video-column/entities/video-column.entity';

@Entity('video_setting', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '视频相关配置表',
})
@Index('idx_video_pool_id_title', ['video_pool_id', 'title'])
@Index('idx_userId', ['userId'])
export class VideoSetting {
  @PrimaryColumn({
    name: 'video_pool_id',
    type: 'varchar',
    length: 32,
    comment: '主键id',
    collation: 'utf8mb4_unicode_ci',
  })
  video_pool_id: string;

  @Column({
    name: 'userId',
    type: 'varchar',
    length: 50,
    nullable: false,
    comment: '用户ID',
    collation: 'utf8_unicode_ci',
  })
  userId: string;

  @Column({
    name: 'title',
    type: 'varchar',
    length: 200,
    nullable: true,
    comment: '标题',
    collation: 'utf8mb4_unicode_ci',
  })
  title?: string;

  @Column({
    name: 'total_like_count',
    type: 'int',
    unsigned: true,
    default: 0,
    comment: '该视频总点赞数（冗余，与 viewer_video_like 汇总一致）',
  })
  total_like_count: number;

  @Column({
    name: 'outline_enabled',
    type: 'char',
    length: 1,
    default: 'N',
    comment: '章节大纲开关：Y-开启 N-关闭',
    collation: 'utf8mb4_unicode_ci',
  })
  outline_enabled: 'Y' | 'N';

  @Column({
    name: 'pdf_material_id',
    type: 'varchar',
    length: 36,
    nullable: true,
    comment: '关联的PDF素材ID',
    collation: 'utf8mb4_unicode_ci',
  })
  pdf_material_id?: string | null;

  @ManyToOne(() => User, (user) => user.videoSettings, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId', referencedColumnName: 'userId' })
  user: Relation<User>;

  @OneToMany(() => ClassifyVideo, (classifyVideo) => classifyVideo.classify)
  classifyVideos: ClassifyVideo[];
}

@Entity('classify', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '分类表',
})
@Index(['user'])
export class Classify {
  @PrimaryGeneratedColumn({ comment: '分类id' })
  classifyId: number;

  @Column({
    comment: '分类类型',
    type: 'varchar',
    length: 100,
  })
  classifyType: 'column';

  @Column({
    comment: '分类名称',
    type: 'varchar',
    default: '',
  })
  classifyName: string;

  @Column({
    comment: '更新时间',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updateTime: Date;

  @Column({
    comment: '创建时间',
    type: 'datetime',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createTime: Date;

  @OneToMany(() => ClassifyVideo, (classifyVideo) => classifyVideo.classify)
  classifyVideos: ClassifyVideo[];

  @ManyToOne(() => User, (users) => users.classify, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId', referencedColumnName: 'userId' })
  user: Relation<User>;

  @OneToOne(() => VideoColumn, (videoColumn) => videoColumn.classify, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'classifyId', referencedColumnName: 'columnId' })
  videoColumn: Relation<VideoColumn>;
}

@Entity('classify_video', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '分类和视频关系表',
})
@Index(['classify', 'order'])
@Unique(['classify', 'videoSetting'])
export class ClassifyVideo {
  @PrimaryGeneratedColumn({ comment: '分类和视频关系id' })
  relationId: number;

  @Column({ comment: '排序(数字越大，排序越前)', type: 'int' })
  order: number;

  @Column({
    comment: '更新时间',
    type: 'timestamp',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updateTime: Date;

  @ManyToOne(() => Classify, (classify) => classify.classifyVideos, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'classifyId', referencedColumnName: 'classifyId' })
  classify: Relation<Classify>;

  @ManyToOne(
    () => VideoSetting,
    (videoSetting) => videoSetting.classifyVideos,
    {
      onDelete: 'CASCADE',
    },
  )
  @JoinColumn({ name: 'video_pool_id', referencedColumnName: 'video_pool_id' })
  videoSetting: Relation<VideoSetting>;
}
