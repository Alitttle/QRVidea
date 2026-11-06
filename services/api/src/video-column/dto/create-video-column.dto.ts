import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  IsOptional,
  IsEnum,
  IsDateString,
  Matches,
  ValidateIf,
  IsUrl,
  ValidateNested,
  IsArray,
  IsIn,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { AccessPermissionSettingDto } from './whitelist.dto';
import { ColumnFormSettingDto } from './column-form-template.dto';
import { ColumnAntiRecordDto } from './column-anti-record.dto';

export enum ShelfStatus {
  NOT_ON_SHELF = 0, // 未上架
  IMMEDIATELY_ON_SHELF = 1, // 已上架
  SCHEDULED_ON_SHELF = 2, // 定时上架
}

export enum AccessType {
  FREE = 'free',
  PASSWORD = 'password',
  PREMISSION = 'premission',
}

export type AccessTypeString = 'free' | 'password' | 'premission';

/**
 * 专栏外观风格（PQYO-22908 决策 D3）
 * 与观看页 data-theme 的 kebab-case 映射见 cuplayer-watch utils/column-appearance.ts
 */
export enum AppearanceStyle {
  WHITE = 'white',
  DEEP_BLUE = 'deepBlue',
  RED = 'red',
  GOLD = 'gold',
  WHITE_SLIDE = 'whiteSlide',
}

/** 外观风格合法取值列表（DTO 校验与服务端归一共用） */
export const APPEARANCE_STYLE_VALUES: string[] = Object.values(AppearanceStyle);

export class CreateVideoColumnDto {
  @ApiProperty({
    description: '专栏名称',
    required: true,
    maxLength: 64,
    example: '知识30讲',
  })
  @IsNotEmpty({ message: '专栏名称不能为空' })
  @IsString({ message: '专栏名称必须是字符串' })
  @MaxLength(64, { message: '专栏名称不能超过64个字符' })
  columnName: string;

  @ApiProperty({
    description: '专栏简介',
    required: false,
    maxLength: 120,
    example: '倾情奉献,30讲说清楚知识的来龙去脉',
  })
  @IsOptional()
  @IsString({ message: '专栏简介必须是字符串' })
  @MaxLength(120, { message: '专栏简介不能超过120个字符' })
  columnIntro?: string;

  @ApiProperty({
    description: '专栏封面图片URL，仅支持 png、jpg、gif、webp 格式',
    required: false,
    maxLength: 500,
  })
  @IsOptional()
  @IsUrl({}, { message: '专栏封面必须是URL' })
  @Matches(/\.(png|jpe?g|gif|webp)(\?.*)?$/i, {
    message: '专栏封面图片仅支持 png、jpg、gif、webp 格式',
  })
  @MaxLength(500, { message: '专栏封面URL不能超过500个字符' })
  coverUrl?: string;

  @ApiProperty({
    description: '专栏介绍（富文本）',
    required: false,
  })
  @IsOptional()
  @IsString({ message: '专栏介绍必须是字符串' })
  columnDesc?: string;

  @ApiProperty({
    description: '发布渠道（固定 web）',
    required: false,
    default: 'web',
    example: 'web',
    enum: ['web'],
  })
  @IsOptional()
  @IsIn(['web'], { message: '发布渠道仅支持 web' })
  publishChannel?: string;

  @ApiProperty({
    description: '上架状态：0-未上架，1-立即上架，2-定时上架',
    required: false,
    default: ShelfStatus.NOT_ON_SHELF,
    enum: ShelfStatus,
  })
  @IsOptional()
  @Transform(({ value }) => parseInt(String(value), 10))
  @IsEnum(ShelfStatus, { message: '上架状态必须是0、1或2' })
  shelfStatus?: ShelfStatus;

  @ApiProperty({
    description: '上架时间（定时上架时必填）',
    required: false,
    example: '2024-01-01T00:00:00.000Z',
  })
  @IsOptional()
  @IsDateString({}, { message: '上架时间格式不正确' })
  @ValidateIf(
    (o: CreateVideoColumnDto) =>
      o.shelfStatus === ShelfStatus.SCHEDULED_ON_SHELF,
  )
  @IsNotEmpty({ message: '定时上架时必须填写上架时间' })
  shelfAt?: string;

  @ApiProperty({
    description: '获取形式：free-免费，password-密码',
    required: false,
    default: AccessType.FREE,
    enum: AccessType,
  })
  @IsOptional()
  @IsEnum(AccessType, { message: '获取形式必须是free或password' })
  accessType?: AccessType;

  @ApiProperty({
    description: '访问密码（当获取形式为password时必填，3-12位数字字母）',
    required: false,
    example: 'abc123',
  })
  @IsOptional()
  @IsString({ message: '访问密码必须是字符串' })
  @Matches(/^[a-zA-Z0-9]{3,12}$/, {
    message: '访问密码必须是3-12位数字或字母',
  })
  @ValidateIf((o: CreateVideoColumnDto) => o.accessType === AccessType.PASSWORD)
  @IsNotEmpty({ message: '密码获取形式时必须填写访问密码' })
  accessPassword?: string;

  @ApiProperty({
    description:
      '外观风格：white-白色，deepBlue-深蓝，red-红色，gold-金色，whiteSlide-白色(滑动切换)；缺省落 white（新建默认，决策 D4）',
    required: false,
    default: AppearanceStyle.WHITE,
    enum: AppearanceStyle,
  })
  @IsOptional()
  @IsIn(APPEARANCE_STYLE_VALUES, {
    message: '外观风格仅支持 white、deepBlue、red、gold、whiteSlide 之一',
  })
  appearanceStyle?: AppearanceStyle;

  @ApiProperty({
    description: '专栏观看权限设置',
    required: false,
    type: () => AccessPermissionSettingDto,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AccessPermissionSettingDto)
  accessPermissions?: AccessPermissionSettingDto[];

  @ApiProperty({
    description: '信息登记表单配置',
    required: false,
    type: () => ColumnFormSettingDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ColumnFormSettingDto)
  formSetting?: ColumnFormSettingDto;

  @ApiProperty({
    description:
      '专栏级防录屏配置（PQYO-22908 需求3）；缺省 = 不配置（默认关闭，决策 D5）',
    required: false,
    type: () => ColumnAntiRecordDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ColumnAntiRecordDto)
  antiRecord?: ColumnAntiRecordDto;
}
