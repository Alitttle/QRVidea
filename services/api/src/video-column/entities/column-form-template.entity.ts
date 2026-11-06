import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Relation,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import apollo from '../../config/runtime-settings';
import { VideoColumn } from './video-column.entity';

/** 表单字段类型（与前端截图一致） */
export enum FormFieldType {
  /** 姓名 */
  NAME = 'name',
  /** 邮箱 */
  EMAIL = 'email',
  /** 手机号码 */
  PHONE = 'phone',
  /** 单选 */
  RADIO = 'radio',
  /** 多选 */
  CHECKBOX = 'checkbox',
  /** 地域 */
  REGION = 'region',
  /** 文本 */
  TEXT = 'text',
  /** 长文本 */
  TEXTAREA = 'textarea',
  /** 图片 */
  IMAGE = 'image',
}

export interface FormField {
  fieldKey: string;
  fieldLabel: string;
  fieldType: FormFieldType;
  required: boolean;
  maxLength?: number;
  options?: string[];
  placeholder?: string;
}

/**
 * 专栏信息收集表单模板
 * 管理后台创建，可被多个专栏复用（多对一）
 */
@Entity('column_form_template', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '专栏信息收集表单模板',
})
@Index('idx_column_form_template_user', ['userId'])
export class ColumnFormTemplate {
  @PrimaryGeneratedColumn({ comment: '模板ID' })
  id: number;

  @Column({
    comment: '模板名称',
    type: 'varchar',
    length: 64,
    nullable: false,
  })
  name: string;

  @Column({
    comment: '模板描述',
    type: 'varchar',
    length: 255,
    default: '',
  })
  description: string;

  @Column({
    comment: '表单字段配置（JSON数组）',
    type: 'json',
    nullable: false,
  })
  fields: FormField[];

  @Column({
    comment: '所属账号用户ID',
    name: 'user_id',
    type: 'varchar',
    length: 36,
    nullable: false,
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

  @OneToMany(() => VideoColumn, (videoColumn) => videoColumn.formTemplate)
  videoColumns?: Relation<VideoColumn>[];
}

export enum ViewerFormRecordStatus {
  PENDING_REVIEW = 0,
  APPROVED = 1,
  REJECTED = 2,
}

/**
 * 观众信息登记记录表
 *
 * 唯一索引 (columnId, viewerId)：columnId 非空时同一观众同一专栏仅一条；columnId 为 NULL 时
 * MySQL 将 NULL 视为互不相等，故同一观众可有多条独立登记（不违反唯一约束）。
 */
@Entity('viewer_form_record', {
  database: apollo.getCuplayerMysqlDatabase(),
  comment: '观众信息登记记录表',
})
@Index('idx_viewer_form_record_column_viewer', ['columnId', 'viewerId'], {
  unique: true,
})
@Index('idx_viewer_form_record_column', ['columnId'])
@Index('idx_viewer_form_record_viewer', ['viewerId'])
@Index('idx_viewer_form_record_template_created', [
  'formTemplateId',
  'created_at',
])
export class ViewerFormRecord {
  @PrimaryGeneratedColumn({ comment: '记录ID' })
  id: number;

  @Column({
    name: 'column_id',
    type: 'int',
    nullable: true,
    comment: '专栏ID；与专栏无关的独立登记时为 NULL',
  })
  columnId: number | null;

  @Column({
    name: 'viewer_id',
    type: 'varchar',
    length: 36,
    nullable: false,
    comment: '观众ID',
  })
  viewerId: string;

  @Column({
    name: 'form_template_id',
    type: 'int',
    nullable: true,
    comment:
      '表单模板ID（记录当时使用的模板）；模板删除后由外键置为 NULL，登记数据仍保留',
  })
  formTemplateId: number | null;

  @Column({
    name: 'form_data',
    type: 'json',
    nullable: false,
    comment: '观众填写的表单数据（JSON对象）',
  })
  formData: Record<string, unknown>;

  @Column({
    name: 'status',
    type: 'tinyint',
    width: 1,
    default: ViewerFormRecordStatus.APPROVED,
    comment: '状态：0-待审核，1-已通过，2-已拒绝',
  })
  status: ViewerFormRecordStatus;

  @Column({
    name: 'review_note',
    type: 'varchar',
    length: 255,
    default: '',
    comment: '审核备注（拒绝原因等）',
  })
  reviewNote: string;

  @ManyToOne(() => VideoColumn, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'column_id', referencedColumnName: 'columnId' })
  videoColumn: Relation<VideoColumn> | null;

  @ManyToOne(() => ColumnFormTemplate, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'form_template_id' })
  formTemplate: Relation<ColumnFormTemplate> | null;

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
