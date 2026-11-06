import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Relation,
  Index,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { VideoColumn } from '../../video-column/entities/video-column.entity';
import { VideoSetting } from '../../video/entity/video_setting.entity';
import { UserCategoryItemType } from '../../user-video-category/enums/user-category-item-type.enum';

@Entity('cata_content_item', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: 'cata 分类与视频/专栏关联（排序）',
})
@Index('idx_cata_content_user_cata_sort', ['userId', 'cataid', 'sortOrder'])
@Index('idx_cata_content_user_video', ['userId', 'videoSetting'])
@Index('idx_cata_content_user_cata_type', ['userId', 'cataid', 'itemType'])
export class CataContentItem {
  @PrimaryGeneratedColumn({ name: 'relation_id', comment: '关系id' })
  relationId: number;

  @Column({
    name: 'user_id',
    type: 'varchar',
    length: 50,
    comment: '用户ID（与 video_setting.userId 一致）',
    collation: 'utf8_unicode_ci',
  })
  userId: string;

  @Column({
    name: 'cataid',
    type: 'bigint',
    comment: 'Polyv 分类 cataid',
  })
  cataid: string;

  @Column({
    name: 'item_type',
    type: 'varchar',
    length: 16,
    comment: 'video | column',
  })
  itemType: UserCategoryItemType;

  @ManyToOne(() => VideoSetting, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'video_pool_id',
    referencedColumnName: 'video_pool_id',
  })
  videoSetting: Relation<VideoSetting> | null;

  @Column({
    name: 'column_id',
    type: 'int',
    nullable: true,
    comment: '专栏 id，item_type=column 时必填',
  })
  columnId: number | null;

  @ManyToOne(() => VideoColumn, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'column_id', referencedColumnName: 'columnId' })
  videoColumn: Relation<VideoColumn> | null;

  @Column({
    name: 'sort_order',
    type: 'int',
    default: 0,
    comment: '分类内排序，升序越小越靠前',
  })
  sortOrder: number;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
  })
  updatedAt: Date;
}
