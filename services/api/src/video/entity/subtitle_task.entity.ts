import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import apollo from '../../config/runtime-settings';

/** 与 MySQL `subtitle_task.status` enum 取值一致 */
export const SUBTITLE_TASK_STATUS_VALUES = [
  'INIT',
  'TEST_INIT',
  'PROCESSING',
  'SUCCESS',
  'WAIT_FOR_PUBLISH',
  'PUBLISHED',
  'TEST-ADD',
  'TEST-ADD-3',
  'FAIL',
  'ERROR',
  'DELETE',
  'CANCEL',
  'TEST-ADD-2',
] as const;

export type SubtitleTaskStatus = (typeof SUBTITLE_TASK_STATUS_VALUES)[number];

@Entity('subtitle_task', {
  database: apollo.getPrimaryMysqlDatabase(),
  comment: '字幕任务表',
})
@Index('idx_video_pool_id', ['video_pool_id'])
@Index('idx_status', ['status'])
@Index('idx_user_id', ['user_id'])
@Index('idx_sp_task_id', ['sp_task_id'])
@Index('idx_update_time', ['update_time'])
@Index('idx_sp_task_id_2', ['sp_task_id_2'])
export class SubtitleTask {
  @PrimaryGeneratedColumn({ type: 'bigint', comment: '任务id' })
  id: number;

  @Column({
    name: 'user_id',
    type: 'varchar',
    length: 50,
    comment: '用户id',
  })
  user_id: string;

  @Column({
    name: 'video_pool_id',
    type: 'varchar',
    length: 32,
    comment: '视频id',
    collation: 'utf8mb4_unicode_ci',
  })
  video_pool_id: string;

  @Column({
    name: 'priority',
    type: 'int',
    default: 10,
    comment: '任务优先级（默认为10，数值越低优先级越高）',
  })
  priority: number;

  @Column({
    name: 'status',
    type: 'enum',
    enum: SUBTITLE_TASK_STATUS_VALUES,
    default: 'INIT',
    comment:
      '任务状态（INIT-初始化，TEST_INIT-测试初始化，PROCESSING-处理中，SUCCESS-待发布，WAIT_FOR_PUBLISH-待发布, PUBLISHED-已发布, FAIL-失败，ERROR-错误，DELETE-已删除，CANCEL-已取消）',
  })
  status: SubtitleTaskStatus;

  @Column({
    name: 'aac_link',
    type: 'varchar',
    length: 500,
    nullable: true,
    comment: '音频文件链接',
  })
  aac_link?: string | null;

  @Column({
    name: 'subtitle_link',
    type: 'varchar',
    length: 255,
    nullable: true,
    comment: '字幕链接',
  })
  subtitle_link?: string | null;

  @Column({
    name: 'punctuation_subtitle_link',
    type: 'varchar',
    length: 255,
    nullable: true,
    comment: '字幕链接（带标点符号）',
  })
  punctuation_subtitle_link?: string | null;

  @Column({
    name: 'subtitle_name',
    type: 'varchar',
    length: 50,
    default: '智能字幕',
    comment: '字幕名称(发布之后会显示到播放器上)',
    collation: 'utf8mb4_unicode_ci',
  })
  subtitle_name: string;

  @Column({
    name: 'duration',
    type: 'int',
    default: 0,
    comment: '音频时长(单位：秒，向上取正)',
  })
  duration: number;

  @Column({
    name: 'sp_duration',
    type: 'int',
    default: 0,
    comment: '计费音频时长(单位：秒，向上取正)',
  })
  sp_duration: number;

  @Column({
    name: 'sp_task_id',
    type: 'bigint',
    nullable: true,
    comment: '厂商任务id',
  })
  sp_task_id?: number | null;

  @Column({
    name: 'sp_task_id_2',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '厂商任务id, 用于替换bigint类型的sp_task_id',
  })
  sp_task_id_2?: string | null;

  @Column({
    name: 'sp',
    type: 'varchar',
    length: 16,
    nullable: true,
    comment: '厂商类型（TENCENT-腾讯）',
  })
  sp?: string | null;

  @Column({
    name: 'sp_engine_model',
    type: 'varchar',
    length: 30,
    comment: '厂商应用的模型',
  })
  sp_engine_model: string;

  @Column({
    name: 'child_id',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '子账号id（如果是子账号操作）',
  })
  child_id?: string | null;

  @Column({
    name: 'uploader',
    type: 'varchar',
    length: 50,
    nullable: true,
    comment: '上传者昵称（若子账号上传则取子账号的，若不是则主账号）',
  })
  uploader?: string | null;

  @Column({
    name: 'remark',
    type: 'varchar',
    length: 255,
    nullable: true,
    comment: '备注信息（异常/错误信息记录）',
  })
  remark?: string | null;

  @Column({
    name: 'create_time',
    type: 'datetime',
    comment: '创建时间',
  })
  create_time: Date;

  @Column({
    name: 'update_time',
    type: 'datetime',
    comment: '更新时间',
  })
  update_time: Date;

  @Column({
    name: 'finish_time',
    type: 'datetime',
    nullable: true,
    comment: '完成时间',
  })
  finish_time?: Date | null;

  @Column({
    name: 'delete_time',
    type: 'datetime',
    nullable: true,
    comment: '删除时间',
  })
  delete_time?: Date | null;

  @Column({
    name: 'auto_apply_enabled',
    type: 'char',
    length: 1,
    default: 'N',
    comment:
      '是否自动发布(应用)智能字幕到对应的视频上, Y:自动应用, N:走正常的校验发布流程',
  })
  auto_apply_enabled: 'Y' | 'N';

  @Column({
    name: 'preference_enabled',
    type: 'char',
    length: 1,
    default: 'N',
    comment: '是否默认首选, 取值 Y 或 N',
  })
  preference_enabled: 'Y' | 'N';

  @Column({
    name: 'language',
    type: 'varchar',
    length: 64,
    nullable: true,
    comment: '字幕语言',
    collation: 'utf8mb4_unicode_ci',
  })
  language?: string | null;

  @Column({
    name: 'business_type',
    type: 'varchar',
    length: 20,
    nullable: true,
    comment: '业务类型',
  })
  business_type?: string | null;

  @Column({
    name: 'business_param_json',
    type: 'json',
    nullable: true,
    comment: '业务参数json',
  })
  business_param_json?: Record<string, unknown> | unknown[] | null;

  @Column({
    name: 'target_languages',
    type: 'varchar',
    length: 255,
    nullable: true,
    comment: '翻译字幕语言，多个用逗号隔开',
    collation: 'utf8mb4_unicode_ci',
  })
  target_languages?: string | null;
}
