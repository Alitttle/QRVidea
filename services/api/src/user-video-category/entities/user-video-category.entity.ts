import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Relation,
  Index,
  Unique,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { User } from '../../user/entity/user.entity';
import { VideoColumn } from '../../video-column/entities/video-column.entity';
import { VideoSetting } from '../../video/entity/video_setting.entity';
import { UserCategoryItemType } from '../enums/user-category-item-type.enum';

const MAX_CATEGORY_LEVEL = 4 as const;

@Entity('user_video_category', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '用户视频/专栏分类树（最多4级）',
})
@Index('idx_user_video_category_user_parent', ['userId', 'parentId'])
export class UserVideoCategory {
  @PrimaryGeneratedColumn({ name: 'category_id', comment: '分类id' })
  categoryId: number;

  @Column({
    name: 'user_id',
    type: 'varchar',
    length: 50,
    comment: '用户ID',
    collation: 'utf8_unicode_ci',
  })
  userId: string;

  @Column({
    name: 'parent_id',
    type: 'int',
    nullable: true,
    comment: '父分类id，根节点为空',
  })
  parentId: number | null;

  @ManyToOne(() => UserVideoCategory, (c) => c.children, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'parent_id' })
  parent: Relation<UserVideoCategory> | null;

  @OneToMany(() => UserVideoCategory, (c) => c.parent)
  children: Relation<UserVideoCategory>[];

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id', referencedColumnName: 'userId' })
  user: Relation<User>;

  @Column({
    name: 'category_name',
    type: 'varchar',
    length: 128,
    comment: '分类名称',
  })
  categoryName: string;

  @Column({
    name: 'cover_image_url',
    type: 'varchar',
    length: 500,
    nullable: true,
    comment: '分类封面图地址',
  })
  coverImageUrl: string | null;

  @Column({
    name: 'description',
    type: 'text',
    nullable: true,
    comment: '分类说明',
  })
  description: string | null;

  @Column({
    name: 'sort_order',
    type: 'int',
    default: 0,
    comment: '同级排序，越小越靠前',
  })
  sortOrder: number;

  /** 1-4，根为1 */
  @Column({
    name: 'level',
    type: 'tinyint',
    comment: '层级深度，最大4',
  })
  level: 1 | 2 | 3 | 4;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
  })
  created_at: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
    onUpdate: 'CURRENT_TIMESTAMP(6)',
  })
  updated_at: Date;

  @OneToMany(() => UserCategoryItem, (i) => i.category)
  items: Relation<UserCategoryItem>[];
}

export { MAX_CATEGORY_LEVEL };

/**
 * 分类与（视频 | 专栏）的中间表；视频侧直接关联 video_setting
 */
@Entity('user_category_item', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '用户分类与视频/专栏关联表',
})
@Index('idx_user_category_item_category', ['categoryId'])
@Unique('uk_user_category_item_video', ['categoryId', 'videoSetting'])
@Unique('uk_user_category_item_column', ['categoryId', 'columnId'])
export class UserCategoryItem {
  @PrimaryGeneratedColumn({ name: 'relation_id', comment: '关系id' })
  relationId: number;

  @Column({ name: 'category_id', type: 'int' })
  categoryId: number;

  @ManyToOne(() => UserVideoCategory, (c) => c.items, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'category_id' })
  category: Relation<UserVideoCategory>;

  @Column({
    name: 'item_type',
    type: 'varchar',
    length: 16,
    comment: 'video | column',
  })
  itemType: UserCategoryItemType;

  /** item_type=video 时关联 video_setting（外键列 video_pool_id） */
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
    comment: '分类内排序，升序越小越靠前（与 ClassifyVideo.order 一致）',
  })
  sortOrder: number;

  @CreateDateColumn({
    name: 'created_at',
    type: 'datetime',
    precision: 6,
    default: () => 'CURRENT_TIMESTAMP(6)',
  })
  created_at: Date;
}
