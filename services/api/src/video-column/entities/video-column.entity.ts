import {
  Entity,
  PrimaryGeneratedColumn,
  OneToOne,
  Relation,
  ManyToOne,
  OneToMany,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
  JoinColumn,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { Classify } from '../../video/entity/video_setting.entity';
import { Viewer } from '../../viewer/entity/viewer.entity';
import { VideoColumnAccessPermission } from './video-column-access-permission.entity';
import { AccessTypeString } from '../dto/create-video-column.dto';
import { ColumnFormTemplate } from './column-form-template.entity';

@Entity('video_column', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '专栏表',
})
@Index('idx_shelf_status_created_at', ['shelfStatus', 'created_at'])
@Index('idx_video_column_form_template_id', ['formTemplateId'])
export class VideoColumn {
  @PrimaryGeneratedColumn({ comment: '专栏id' })
  columnId: number;

  @Column({
    name: 'rid',
    type: 'char',
    length: 8,
    unique: true,
    nullable: false,
    comment: '唯一8位随机ID',
  })
  rid: string;

  @Column({
    comment: '专栏名称',
    type: 'varchar',
    length: 64,
    default: '',
  })
  columnName: string;

  @Column({
    comment: '专栏简介',
    type: 'varchar',
    length: 120,
    default: '',
  })
  columnIntro: string;

  @Column({
    comment: '专栏封面',
    type: 'varchar',
    length: 500,
    default: '',
  })
  coverUrl: string;

  @Column({
    comment: '专栏介绍',
    type: 'text',
    nullable: true,
  })
  columnDesc?: string | null;

  @Column({
    comment: '发布渠道：weixinH5-微信H5，web-Web',
    type: 'varchar',
    length: 50,
    default: 'web',
  })
  publishChannel: string;

  @Column({
    comment: '上架状态：0-未上架，1-已上架，2-定时上架',
    type: 'tinyint',
    width: 1,
    default: 0,
  })
  shelfStatus: 0 | 1 | 2;

  @Column({
    comment: '上架时间',
    type: 'datetime',
    nullable: true,
  })
  shelfAt?: Date | null;

  @Column({
    comment: '获取形式：free-免费，password-密码',
    type: 'varchar',
    length: 20,
    default: 'free',
  })
  accessType: AccessTypeString;

  @Column({
    comment: '访问密码（当获取形式为密码时生效）',
    type: 'varchar',
    length: 64,
    default: '',
  })
  accessPassword: string;

  @Column({
    name: 'form_template_id',
    type: 'int',
    nullable: true,
    comment: '关联的信息收集表单模板ID，为空表示不开启信息登记',
  })
  formTemplateId: number | null;

  @Column({
    name: 'form_need_review',
    type: 'tinyint',
    width: 1,
    default: 0,
    comment: '信息登记是否需要审核：0-不需要，1-需要',
  })
  formNeedReview: boolean;

  @Column({
    name: 'form_show_before_subscribe',
    type: 'tinyint',
    width: 1,
    default: 0,
    comment: '信息登记弹出时机：0-订阅后弹出，1-进入页面马上弹出（订阅前）',
  })
  formShowBeforeSubscribe: boolean;

  @Column({
    name: 'appearance_style',
    comment:
      '外观风格：white-白色，deepBlue-深蓝，red-红色，gold-金色，whiteSlide-白色(滑动切换)',
    type: 'varchar',
    length: 20,
    default: 'whiteSlide',
  })
  appearanceStyle: string;

  @Column({
    name: 'anti_record_config',
    type: 'text',
    nullable: true,
    comment: '专栏级防录屏配置 JSON，NULL=关闭',
  })
  antiRecordConfig?: string | null;

  // 声明为 boolean：MySQL 侧仍是 tinyint(1)（TypeORM 的 boolean 即 tinyint），
  // 但只有声明成 boolean，TypeORM 回填的才是 true/false；
  // 若声明成 tinyint，回填的是 0/1 数字，会让 `!== false` 之类判断恒为真（PQYO-23574 开关失效）。
  @Column({
    name: 'learning_material_enabled',
    type: 'boolean',
    default: true,
    comment: '学习资料是否在观看页展示：1-显示，0-关闭',
  })
  learningMaterialEnabled: boolean;

  @ManyToOne(() => ColumnFormTemplate, (tpl) => tpl.videoColumns, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'form_template_id' })
  formTemplate?: Relation<ColumnFormTemplate> | null;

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

  @OneToOne(() => Classify, (classify) => classify.videoColumn)
  classify: Relation<Classify>;

  @OneToMany(
    () => VideoColumnToViewer,
    (videoColumnToViewer) => videoColumnToViewer.videoColumn,
  )
  viewers?: Relation<VideoColumnToViewer>[];

  @OneToMany(
    () => VideoColumnAccessPermission,
    (videoColumnAccessPermission) => videoColumnAccessPermission.videoColumn,
  )
  accessPermissions?: Relation<VideoColumnAccessPermission>[];
}

@Entity('video_column_to_viewer', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '专栏观众关系表',
})
@Unique(['videoColumn', 'viewer'])
export class VideoColumnToViewer {
  @PrimaryGeneratedColumn({ comment: '专栏观众关系id' })
  relationId: number;

  @Column({
    name: 'userId',
    type: 'varchar',
    length: 36,
    nullable: false,
    comment: '用户ID',
  })
  userId: string;

  @ManyToOne(() => VideoColumn, (videoColumn) => videoColumn.viewers)
  videoColumn: Relation<VideoColumn>;

  @ManyToOne(() => Viewer, (viewer) => viewer.videoColumns)
  viewer: Relation<Viewer>;

  @CreateDateColumn({
    name: 'subscribed_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    comment: '订阅时间',
  })
  subscribeAt: Date;

  @OneToMany(
    () => VideoColumnViewerStat,
    (videoColumnViewerStat) => videoColumnViewerStat.videoColumnToViewer,
  )
  stats?: Relation<VideoColumnViewerStat>[];
}

@Entity('video_column_viewer_stat', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '专栏下观众与视频统计表',
})
@Unique(['columnId', 'videoId', 'viewerId'])
@Index('idx_video_column_viewer_stat_relation', [
  'videoColumnToViewerRelationId',
])
@Index('idx_video_column_viewer_stat_column', ['columnId'])
@Index('idx_video_column_viewer_stat_viewer', ['viewerId'])
export class VideoColumnViewerStat {
  @PrimaryGeneratedColumn({ comment: '统计id' })
  id: number;

  @Column({
    name: 'videoColumnToViewerRelationId',
    type: 'int',
    nullable: false,
    comment: '专栏观众关系id',
  })
  videoColumnToViewerRelationId: number;

  @ManyToOne(
    () => VideoColumnToViewer,
    (videoColumnToViewer) => videoColumnToViewer.stats,
    { nullable: false, onDelete: 'CASCADE' },
  )
  @JoinColumn({
    name: 'videoColumnToViewerRelationId',
    referencedColumnName: 'relationId',
  })
  videoColumnToViewer: Relation<VideoColumnToViewer>;

  @Column({
    name: 'videoId',
    type: 'varchar',
    length: 64,
    collation: 'utf8_unicode_ci',
    comment: '视频ID',
  })
  videoId: string;

  @Column({
    name: 'viewerId',
    type: 'varchar',
    length: 36,
    collation: 'utf8_unicode_ci',
    comment: '观众ID',
  })
  viewerId: string;

  @Column({
    name: 'columnId',
    type: 'int',
    comment: '专栏ID',
  })
  columnId: number;

  @Column({
    name: 'playDuration',
    type: 'bigint',
    default: () => '0',
    comment: '播放时长（秒）',
  })
  playDuration: number;

  @Column({
    name: 'videoView',
    type: 'int',
    default: () => '0',
    comment: '播放次数',
  })
  videoView: number;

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
