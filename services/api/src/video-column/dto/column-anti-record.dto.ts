import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  COLUMN_ANTI_RECORD_CONTENT_TYPES,
  COLUMN_ANTI_RECORD_MARQUEE_FONT_SIZE_MAX,
  COLUMN_ANTI_RECORD_MARQUEE_FONT_SIZE_MIN,
  COLUMN_ANTI_RECORD_MARQUEE_MAX_LENGTH,
  COLUMN_ANTI_RECORD_MARQUEE_SHOW_MODES,
  COLUMN_ANTI_RECORD_MARQUEE_SPEED_VALUES,
  COLUMN_ANTI_RECORD_OPACITY_MAX,
  COLUMN_ANTI_RECORD_OPACITY_MIN,
  COLUMN_ANTI_RECORD_TYPES,
  COLUMN_ANTI_RECORD_WATERMARK_FONT_SIZES,
  COLUMN_ANTI_RECORD_WATERMARK_MAX_LENGTH,
  type ColumnAntiRecordContentType,
  type ColumnAntiRecordDoubleEnabled,
  type ColumnAntiRecordMarqueeShowMode,
  type ColumnAntiRecordType,
  type ColumnAntiRecordWatermarkFontSize,
} from '../anti-record-config';

/**
 * 专栏级防录屏配置 DTO（create/update 共用，§2.1）
 * 校验边界对齐点播单视频防录屏弹窗（marquee 50 / watermark 20、字号、透明度、速度档位）
 */
export class ColumnAntiRecordDto {
  @ApiProperty({ description: '总开关', example: true })
  @IsBoolean({ message: '防录屏开关必须是布尔值' })
  enabled: boolean;

  @ApiProperty({
    description:
      '防录屏类型：marquee-跑马灯，watermark-水印（开启时必填；关闭可缺省）',
    enum: COLUMN_ANTI_RECORD_TYPES,
    required: false,
  })
  // 不用 @IsOptional()：它会把 null 一并放过；开启态必须是合法二选一（缺省/null 都算非法），
  // 关闭态（enabled !== true）整条跳过校验（§2.2 显式 { enabled: false } 合法）。
  @ValidateIf((o: ColumnAntiRecordDto) => o.enabled === true)
  @IsIn(COLUMN_ANTI_RECORD_TYPES, {
    message: '防录屏类型仅支持 marquee 或 watermark',
  })
  type?: ColumnAntiRecordType;

  @ApiProperty({
    description:
      '跑马灯内容类型：fixed-固定值，nickname-用户昵称，nicknamePhone-昵称+手机号',
    required: false,
    enum: COLUMN_ANTI_RECORD_CONTENT_TYPES,
  })
  @IsOptional()
  @IsIn(COLUMN_ANTI_RECORD_CONTENT_TYPES, {
    message: '跑马灯内容类型仅支持 fixed、nickname 或 nicknamePhone',
  })
  marqueeType?: ColumnAntiRecordContentType;

  @ApiProperty({
    description: '跑马灯固定值内容',
    required: false,
    maxLength: 50,
  })
  @IsOptional()
  @ValidateIf(
    (o: ColumnAntiRecordDto) =>
      o.type === 'marquee' && (o.marqueeType || 'fixed') === 'fixed',
  )
  @IsNotEmpty({ message: '请输入跑马灯内容' })
  @IsString({ message: '跑马灯内容必须是字符串' })
  @MaxLength(COLUMN_ANTI_RECORD_MARQUEE_MAX_LENGTH, {
    message: `跑马灯内容不能超过${COLUMN_ANTI_RECORD_MARQUEE_MAX_LENGTH}个字符`,
  })
  marquee?: string;

  @ApiProperty({ description: '跑马灯字号', required: false, example: 22 })
  @IsOptional()
  @IsInt({ message: '跑马灯字号必须是整数' })
  @Min(COLUMN_ANTI_RECORD_MARQUEE_FONT_SIZE_MIN, {
    message: `跑马灯字号不能小于${COLUMN_ANTI_RECORD_MARQUEE_FONT_SIZE_MIN}`,
  })
  @Max(COLUMN_ANTI_RECORD_MARQUEE_FONT_SIZE_MAX, {
    message: `跑马灯字号不能大于${COLUMN_ANTI_RECORD_MARQUEE_FONT_SIZE_MAX}`,
  })
  marqueeFontSize?: number;

  @ApiProperty({
    description: '跑马灯字体颜色',
    required: false,
    example: '#000000',
  })
  @IsOptional()
  @IsString({ message: '跑马灯字体颜色必须是字符串' })
  @MaxLength(9, { message: '跑马灯字体颜色格式不正确' })
  marqueeFontColor?: string;

  @ApiProperty({
    description: '跑马灯不透明度（0-100）',
    required: false,
    example: 80,
  })
  @IsOptional()
  @IsInt({ message: '跑马灯不透明度必须是整数' })
  @Min(COLUMN_ANTI_RECORD_OPACITY_MIN, { message: '跑马灯不透明度不能小于0' })
  @Max(COLUMN_ANTI_RECORD_OPACITY_MAX, { message: '跑马灯不透明度不能大于100' })
  marqueeOpacity?: number;

  @ApiProperty({
    description: '跑马灯显示方式：roll-滚动，flicker-闪烁',
    required: false,
    enum: COLUMN_ANTI_RECORD_MARQUEE_SHOW_MODES,
  })
  @IsOptional()
  @IsIn(COLUMN_ANTI_RECORD_MARQUEE_SHOW_MODES, {
    message: '跑马灯显示方式仅支持 roll 或 flicker',
  })
  marqueeShowMode?: ColumnAntiRecordMarqueeShowMode;

  @ApiProperty({
    description: '跑马灯速度档位（对齐点播弹窗档位）',
    required: false,
    enum: [...COLUMN_ANTI_RECORD_MARQUEE_SPEED_VALUES],
  })
  @IsOptional()
  @IsIn([...COLUMN_ANTI_RECORD_MARQUEE_SPEED_VALUES], {
    message: '跑马灯速度档位不合法',
  })
  marqueeSpeed?: string;

  @ApiProperty({
    description: '暗跑马灯：Y/N',
    required: false,
    enum: ['Y', 'N'],
  })
  @IsOptional()
  @IsIn(['Y', 'N'], { message: '暗跑马灯仅支持 Y 或 N' })
  marqueeDoubleEnabled?: ColumnAntiRecordDoubleEnabled;

  @ApiProperty({
    description:
      '水印内容类型：fixed-固定值，nickname-用户昵称，nicknamePhone-昵称+手机号',
    required: false,
    enum: COLUMN_ANTI_RECORD_CONTENT_TYPES,
  })
  @IsOptional()
  @IsIn(COLUMN_ANTI_RECORD_CONTENT_TYPES, {
    message: '水印内容类型仅支持 fixed、nickname 或 nicknamePhone',
  })
  watermarkType?: ColumnAntiRecordContentType;

  @ApiProperty({
    description: '水印固定值内容',
    required: false,
    maxLength: 20,
  })
  @IsOptional()
  @ValidateIf(
    (o: ColumnAntiRecordDto) =>
      o.type === 'watermark' && (o.watermarkType || 'fixed') === 'fixed',
  )
  @IsNotEmpty({ message: '请输入水印内容' })
  @IsString({ message: '水印内容必须是字符串' })
  @MaxLength(COLUMN_ANTI_RECORD_WATERMARK_MAX_LENGTH, {
    message: `水印内容不能超过${COLUMN_ANTI_RECORD_WATERMARK_MAX_LENGTH}个字符`,
  })
  watermarkContent?: string;

  @ApiProperty({
    description: '水印字号：small/middle/large',
    required: false,
    enum: COLUMN_ANTI_RECORD_WATERMARK_FONT_SIZES,
  })
  @IsOptional()
  @IsIn(COLUMN_ANTI_RECORD_WATERMARK_FONT_SIZES, {
    message: '水印字号仅支持 small、middle 或 large',
  })
  watermarkFontSize?: ColumnAntiRecordWatermarkFontSize;

  @ApiProperty({
    description: '水印透明度（0-100）',
    required: false,
    example: 30,
  })
  @IsOptional()
  @IsInt({ message: '水印透明度必须是整数' })
  @Min(COLUMN_ANTI_RECORD_OPACITY_MIN, { message: '水印透明度不能小于0' })
  @Max(COLUMN_ANTI_RECORD_OPACITY_MAX, { message: '水印透明度不能大于100' })
  watermarkOpacity?: number;
}
