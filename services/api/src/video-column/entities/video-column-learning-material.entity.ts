import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { VideoColumn } from './video-column.entity';

/**
 * 专栏学习资料绑定表（PQYO-23574 / D2）。
 *
 * 一个专栏可绑定多份 PDF 素材，`sort_order` 决定观看页展示顺序（从 1 开始）。
 * 素材是软删（`material.status='deleted'`，行保留）→ 表内会保留失效关联行（D11 接受），
 * 查询侧按 `status` 过滤 / 标记失效；DDL 的 FK 级联仅作兜底。
 */
@Entity('video_column_learning_material', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '专栏学习资料绑定表',
})
@Unique('uk_column_material', ['columnId', 'materialId'])
@Index('idx_column_sort', ['columnId', 'sortOrder'])
@Index('idx_material', ['materialId'])
export class VideoColumnLearningMaterial {
  @PrimaryGeneratedColumn({ comment: '主键ID' })
  id: number;

  @Column({
    name: 'column_id',
    type: 'int',
    nullable: false,
    comment: '专栏ID（video_column.columnId）',
  })
  columnId: number;

  @Column({
    name: 'material_id',
    type: 'varchar',
    length: 36,
    nullable: false,
    comment: '素材ID（material.material_id）',
  })
  materialId: string;

  @Column({
    name: 'sort_order',
    type: 'int',
    nullable: false,
    default: 1,
    comment: '排序值，从1开始',
  })
  sortOrder: number;

  @ManyToOne(() => VideoColumn, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'column_id', referencedColumnName: 'columnId' })
  videoColumn?: Relation<VideoColumn>;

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
