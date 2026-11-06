import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  MaxLength,
  IsEnum,
  IsBoolean,
  IsIn,
  ArrayMinSize,
  IsInt,
  Min,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import {
  FormFieldType,
  ViewerFormRecordStatus,
} from '../entities/column-form-template.entity';

// ─── 表单字段定义 ─────────────────────────────────────────────────────────────

export class FormFieldDto {
  @ApiProperty({
    description: '字段唯一标识（英文字母/数字/下划线）',
    example: 'real_name',
  })
  @IsNotEmpty({ message: '字段标识不能为空' })
  @IsString()
  @MaxLength(32)
  fieldKey: string;

  @ApiProperty({ description: '字段显示名称', example: '真实姓名' })
  @IsNotEmpty({ message: '字段名称不能为空' })
  @IsString()
  @MaxLength(32)
  fieldLabel: string;

  @ApiProperty({
    description:
      '字段类型：name-姓名, email-邮箱, phone-手机号码, radio-单选, checkbox-多选, region-地域, text-文本, textarea-长文本, image-图片',
    enum: FormFieldType,
    example: FormFieldType.TEXT,
  })
  @IsEnum(FormFieldType, { message: '字段类型不合法' })
  fieldType: FormFieldType;

  @ApiProperty({ description: '是否必填', example: true })
  @IsBoolean()
  required: boolean;

  @ApiProperty({
    description: '最大长度（name/text/textarea 类型有效）',
    required: false,
    example: 50,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxLength?: number;

  @ApiProperty({
    description:
      '选项列表（radio/checkbox 类型必填；region 类型可选，用于省市区等级联）',
    required: false,
    type: String,
    isArray: true,
    example: ['选项A', '选项B'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @ApiProperty({
    description: '占位提示文字',
    required: false,
    example: '请输入真实姓名',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  placeholder?: string;
}

// ─── 管理端：模板 CRUD DTO ────────────────────────────────────────────────────

export class CreateColumnFormTemplateDto {
  @ApiProperty({ description: '模板名称', example: '基本信息收集' })
  @IsNotEmpty({ message: '模板名称不能为空' })
  @IsString()
  @MaxLength(64, { message: '模板名称不能超过64个字符' })
  name: string;

  @ApiProperty({
    description: '模板描述',
    required: false,
    example: '收集观众姓名和手机号',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: '模板描述不能超过255个字符' })
  description?: string;

  @ApiProperty({
    description: '表单字段配置列表',
    type: () => FormFieldDto,
    isArray: true,
  })
  @IsArray()
  @ArrayMinSize(1, { message: '至少需要一个表单字段' })
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields: FormFieldDto[];
}

export class UpdateColumnFormTemplateDto {
  @ApiProperty({ description: '模板名称', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  name?: string;

  @ApiProperty({ description: '模板描述', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiProperty({
    description: '表单字段配置列表',
    required: false,
    type: () => FormFieldDto,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields?: FormFieldDto[];
}

export class BatchDeleteColumnFormTemplatesDto {
  @ApiProperty({
    description:
      '要删除的模板 ID 列表（同一 ID 会去重；不存在或仍被专栏使用的模板会跳过，不计入成功数）',
    example: [1, 2, 3],
    type: [Number],
  })
  @IsArray()
  @ArrayMinSize(1, { message: '至少传入一个模板ID' })
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  ids: number[];
}

export class BatchDeleteColumnFormTemplatesResultDto {
  @ApiProperty({ description: '成功删除的模板数量', example: 2 })
  deletedCount: number;
}

export class QueryColumnFormTemplateDto {
  @ApiProperty({ description: '页码', required: false, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({ description: '每页数量', required: false, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;

  @ApiProperty({
    description: '关键词，按模板名称或描述模糊搜索',
    required: false,
    example: '基本信息',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  keyword?: string;
}

// ─── 管理端：专栏信息登记配置（在创建/更新专栏时使用）─────────────────────────

export class ColumnFormSettingDto {
  @ApiProperty({
    description: '关联的表单模板ID，传 null 表示关闭信息登记',
    required: false,
    nullable: true,
    example: 1,
  })
  @IsOptional()
  @IsInt({ message: '模板ID必须是整数' })
  formTemplateId?: number | null;

  @ApiProperty({
    description:
      '是否需要审核：true-需要管理员审核后观众才能观看，false-提交即通过',
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  formNeedReview?: boolean;

  @ApiProperty({
    description:
      '表单弹出时机：true-进入页面立即弹出（订阅前），false-订阅后弹出',
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  formShowBeforeSubscribe?: boolean;
}

// ─── 管理端：查询登记记录 DTO ─────────────────────────────────────────────────

export class QueryViewerFormRecordDto {
  @ApiProperty({ description: '页码', required: false, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiProperty({ description: '每页数量', required: false, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;

  @ApiProperty({
    description: '状态筛选：0-待审核，1-已通过，2-已拒绝',
    required: false,
    type: Number,
    enum: [0, 1, 2],
  })
  @IsOptional()
  @Type(() => Number)
  @IsIn([0, 1, 2])
  status?: ViewerFormRecordStatus;

  @ApiProperty({ description: '关键词搜索（观众昵称）', required: false })
  @IsOptional()
  @IsString()
  keyword?: string;
}

export class DownloadFormRecordsDto {
  @ApiProperty({ description: '表单模板ID', example: 1 })
  @Type(() => Number)
  @IsInt({ message: 'templateId 必须是整数' })
  @Min(1, { message: 'templateId 必须大于 0' })
  templateId: number;

  @ApiProperty({
    description: '专栏ID（可选，不传则下载该模板下所有提交）',
    required: false,
    example: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'columnId 必须是整数' })
  @Min(1, { message: 'columnId 必须大于 0' })
  columnId?: number;
}

// ─── 管理端：审核登记记录 DTO ─────────────────────────────────────────────────

export class ReviewFormRecordDto {
  @ApiProperty({
    description: '审核结果：1-通过，2-拒绝',
    type: Number,
    enum: [1, 2],
    example: 1,
  })
  @IsIn([1, 2], { message: '审核结果只能是 1（通过）或 2（拒绝）' })
  @Type(() => Number)
  status: 1 | 2;

  @ApiProperty({
    description: '审核备注（拒绝时建议填写原因）',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reviewNote?: string;
}

// ─── 观众端：提交表单 DTO ─────────────────────────────────────────────────────

export class SubmitViewerFormDto {
  @ApiProperty({
    description: '表单数据（key-value 对象，key 对应模板中的 fieldKey）',
    example: { real_name: '张三', phone: '13800138000' },
  })
  @IsNotEmpty({ message: '表单数据不能为空' })
  formData: Record<string, unknown>;
}

/** 观众端：不关联专栏，仅按模板 ID 提交表单 */
export class SubmitStandaloneViewerFormDto {
  @ApiProperty({
    description: '表单模板 ID（column_form_template.id）',
    example: 1,
  })
  @IsInt({ message: '表单模板ID必须是整数' })
  @Min(1, { message: '表单模板ID无效' })
  @Type(() => Number)
  formTemplateId: number;

  @ApiProperty({
    description: '表单数据（key-value 对象，key 对应模板中的 fieldKey）',
    example: { real_name: '张三', phone: '13800138000' },
  })
  @IsNotEmpty({ message: '表单数据不能为空' })
  formData: Record<string, unknown>;
}

export class SubmitStandaloneViewerFormResponseDto {
  @ApiProperty({ description: '新建登记记录 ID' })
  recordId: number;
}

// ─── 响应 DTO ─────────────────────────────────────────────────────────────────

export class ColumnFormTemplateResponseDto {
  @ApiProperty({ description: '模板ID' })
  id: number;

  @ApiProperty({ description: '模板名称' })
  name: string;

  @ApiProperty({ description: '模板描述' })
  description: string;

  @ApiProperty({
    description: '表单字段配置',
    type: () => FormFieldDto,
    isArray: true,
  })
  fields: FormFieldDto[];

  @ApiProperty({
    description:
      '昨日提交次数（昨日 00:00:00 至今日 00:00:00 内该模板的提交条数），仅详情接口返回',
    example: 5,
    required: false,
  })
  yesterdaySubmitCount?: number;

  @ApiProperty({
    description: '总提交次数（viewer_form_record 中该模板的记录条数）',
    example: 120,
    required: false,
  })
  submitCount?: number;

  @ApiProperty({
    description:
      '被引用次数（被多少专栏使用，video_column.form_template_id 关联数量）',
    example: 3,
    required: false,
  })
  referencedCount?: number;

  @ApiProperty({ description: '创建时间' })
  created_at: Date;

  @ApiProperty({ description: '更新时间' })
  updated_at: Date;
}

export class ColumnFormTemplateListResponseDto {
  @ApiProperty({
    description: '模板列表',
    type: () => ColumnFormTemplateResponseDto,
    isArray: true,
  })
  list: ColumnFormTemplateResponseDto[];

  @ApiProperty({ description: '总数' })
  total: number;
}

export class ViewerFormRecordResponseDto {
  @ApiProperty({ description: '记录ID' })
  id: number;

  @ApiProperty({ description: '观众ID' })
  viewerId: string;

  @ApiProperty({ description: '专栏ID' })
  columnId: number;

  @ApiProperty({
    description: '使用的模板ID；若模板已删除则为 null（登记数据仍保留）',
    nullable: true,
    required: false,
  })
  formTemplateId: number | null;

  @ApiProperty({ description: '观众填写数据' })
  formData: Record<string, unknown>;

  @ApiProperty({
    description: '状态：0-待审核，1-已通过，2-已拒绝',
    enum: ViewerFormRecordStatus,
    example: ViewerFormRecordStatus.PENDING_REVIEW,
  })
  status: ViewerFormRecordStatus;

  @ApiProperty({ description: '审核备注' })
  reviewNote: string;

  @ApiProperty({ description: '提交时间' })
  created_at: Date;

  @ApiProperty({ description: '更新时间' })
  updated_at: Date;
}

export class PendingReviewColumnItemDto {
  @ApiProperty({ description: '专栏 ID' })
  columnId: number;

  @ApiProperty({ description: '专栏名称' })
  columnName: string;

  @ApiProperty({ description: '待审核人数' })
  pendingCount: number;
}

export class PendingReviewColumnListResponseDto {
  @ApiProperty({
    description: '已开启审核且仍有待审记录的专栏',
    type: () => PendingReviewColumnItemDto,
    isArray: true,
  })
  list: PendingReviewColumnItemDto[];

  @ApiProperty({ description: '待审核总人数' })
  totalPending: number;
}

export class ViewerFormRecordListResponseDto {
  @ApiProperty({
    description: '登记记录列表',
    type: () => ViewerFormRecordResponseDto,
    isArray: true,
  })
  list: ViewerFormRecordResponseDto[];

  @ApiProperty({ description: '总数' })
  total: number;
}

/**
 * 观众端查询当前专栏信息登记状态的返回数据
 */
export class ViewerFormStatusResponseDto {
  @ApiProperty({
    description: '是否需要填写信息登记',
    example: true,
  })
  required: boolean;

  @ApiProperty({
    description:
      '当前观众的登记状态：not_submitted-未提交，pending_review-待审核，approved-已通过，rejected-已拒绝',
    type: String,
    enum: ['not_submitted', 'pending_review', 'approved', 'rejected'],
    required: false,
  })
  recordStatus?: 'not_submitted' | 'pending_review' | 'approved' | 'rejected';

  @ApiProperty({
    description: '观众是否可以观看视频（已通过审核或不需要审核）',
    example: false,
  })
  canWatch: boolean;

  @ApiProperty({
    description: [
      '表单弹出时机（required=true 时有效）：',
      'now - 立即弹出（已订阅，或未订阅但配置为订阅前弹出）；',
      'before_subscribe - 订阅前弹出（未订阅 + formShowBeforeSubscribe=true）；',
      'after_subscribe - 订阅后弹出（required=false 时返回，表示观众订阅后前端需再次触发表单弹窗）',
    ].join(''),
    type: String,
    enum: ['now', 'before_subscribe', 'after_subscribe'],
    required: false,
  })
  showTiming?: 'now' | 'before_subscribe' | 'after_subscribe';

  @ApiProperty({
    description: '表单模板信息（仅在需要填写时返回）',
    type: () => ColumnFormTemplateResponseDto,
    required: false,
  })
  formTemplate?: ColumnFormTemplateResponseDto;

  @ApiProperty({
    description:
      '观众上次填写的数据（用于回显缺省值），仅在需要填写时且有历史记录时返回',
    required: false,
  })
  lastFormData?: Record<string, unknown>;

  @ApiProperty({ description: '审核备注（拒绝原因）', required: false })
  reviewNote?: string;
}

// ─── 管理端：按模版获取关联专栏列表 ──────────────────────────────────────────────

export class TemplateBoundColumnItemDto {
  @ApiProperty({ description: '专栏ID' })
  columnId: number;

  @ApiProperty({ description: '专栏RID（前端路由使用的8位ID）' })
  rid: string;

  @ApiProperty({ description: '专栏名称' })
  columnName: string;

  @ApiProperty({ description: '专栏封面URL' })
  coverUrl: string;

  @ApiProperty({
    description: '上架状态：0-未上架，1-已上架，2-定时上架',
    enum: [0, 1, 2],
  })
  shelfStatus: 0 | 1 | 2;

  @ApiProperty({
    description: '上架时间（未上架时为 null）',
    required: false,
    nullable: true,
  })
  shelfAt?: Date | null;

  @ApiProperty({
    description: '已收集的信息登记记录数量（viewer_form_record 条数）',
    example: 22,
  })
  submitCount: number;
}

export class TemplateBoundColumnListResponseDto {
  @ApiProperty({
    description: '使用该模板的专栏列表',
    type: () => TemplateBoundColumnItemDto,
    isArray: true,
  })
  list: TemplateBoundColumnItemDto[];

  @ApiProperty({ description: '总数' })
  total: number;
}
