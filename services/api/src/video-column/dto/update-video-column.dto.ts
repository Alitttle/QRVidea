import { ApiProperty } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  MaxLength,
  IsEnum,
  IsDateString,
  Matches,
  ValidateIf,
  IsUrl,
  ValidateNested,
  IsArray,
  IsIn,
} from 'class-validator';
import {
  ShelfStatus,
  AccessType,
  AppearanceStyle,
  APPEARANCE_STYLE_VALUES,
} from './create-video-column.dto';
import { AccessPermissionSettingDto } from './whitelist.dto';
import { Type } from 'class-transformer';
import { ColumnFormSettingDto } from './column-form-template.dto';
import { ColumnAntiRecordDto } from './column-anti-record.dto';

export class UpdateVideoColumnDto {
  @ApiProperty({
    description: '专栏名称',
    required: false,
    maxLength: 64,
  })
  @IsOptional()
  @IsString({ message: '专栏名称必须是字符串' })
  @MaxLength(64, { message: '专栏名称不能超过64个字符' })
  columnName?: string;

  @ApiProperty({
    description: '专栏简介',
    required: false,
    maxLength: 120,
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
    enum: ['web'],
  })
  @IsOptional()
  @IsIn(['web'], { message: '发布渠道仅支持 web' })
  publishChannel?: string;

  @ApiProperty({
    description: '上架状态：1-立即上架，2-定时上架',
    required: false,
    enum: ShelfStatus,
  })
  @IsOptional()
  @IsEnum(ShelfStatus, { message: '上架状态必须是1或2' })
  shelfStatus?: ShelfStatus;

  @ApiProperty({
    description: '上架时间（定时上架时必填）',
    required: false,
  })
  @IsOptional()
  @IsDateString({}, { message: '上架时间格式不正确' })
  @ValidateIf(
    (o: UpdateVideoColumnDto) =>
      o.shelfStatus === ShelfStatus.SCHEDULED_ON_SHELF,
  )
  @IsOptional()
  shelfAt?: string;

  @ApiProperty({
    description: '获取形式：free-免费，password-密码',
    required: false,
    enum: AccessType,
  })
  @IsOptional()
  @IsEnum(AccessType, { message: '获取形式必须是free或password' })
  accessType?: AccessType;

  @ApiProperty({
    description: '访问密码（当获取形式为password时必填，3-12位数字字母）',
    required: false,
  })
  @IsOptional()
  @IsString({ message: '访问密码必须是字符串' })
  @Matches(/^[a-zA-Z0-9]{3,12}$/, {
    message: '访问密码必须是3-12位数字或字母',
  })
  @ValidateIf((o: UpdateVideoColumnDto) => o.accessType === AccessType.PASSWORD)
  @IsOptional()
  accessPassword?: string;

  @ApiProperty({
    description:
      '外观风格：white-白色，deepBlue-深蓝，red-红色，gold-金色，whiteSlide-白色(滑动切换)',
    required: false,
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
      '专栏级防录屏配置（PQYO-22908 需求3）；缺省 = 不改动，显式传 {enabled:false} = 关闭',
    required: false,
    type: () => ColumnAntiRecordDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ColumnAntiRecordDto)
  antiRecord?: ColumnAntiRecordDto;
}
