import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ExtDto } from '../type';
import { UploadClient } from '../../common/enums/upload-client.enum';

/**
 * 上传入队 / modify-video-base 共用的防录屏字段。
 * 不能复用 VideoPoolExtDto：该类含 domainSwitch=1 等无 class-validator 装饰器的默认值，
 * 全局 ValidationPipe（whitelist + forbidNonWhitelisted）会报 property should not exist。
 */
export class AntiRecordExtDto {
  @ApiProperty({ description: '跑马灯开关：Y-开启 N-关闭', enum: ['Y', 'N'] })
  @IsOptional()
  @IsIn(['Y', 'N'])
  marqueeEnabled?: 'Y' | 'N';

  @ApiProperty({
    description: '跑马灯类型：fixed-固定值 nickname-用户昵称',
    enum: ['fixed', 'nickname'],
  })
  @IsOptional()
  @IsIn(['fixed', 'nickname'])
  marqueeType?: 'fixed' | 'nickname';

  @ApiProperty({ description: '跑马灯文字（fixed 类型时的内容）' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  marquee?: string;

  @ApiProperty({ description: '跑马灯字号（px）' })
  @IsOptional()
  @IsNumber()
  marqueeFontSize?: number;

  @ApiProperty({ description: '跑马灯字体颜色，如 #000000' })
  @IsOptional()
  @IsString()
  marqueeFontColor?: string;

  @ApiProperty({ description: '跑马灯不透明度，0-100（100 为不透明）' })
  @IsOptional()
  @IsNumber()
  marqueeOpacity?: number;

  @ApiProperty({
    description: '跑马灯显示方式：roll-滚动 flicker-闪烁',
    enum: ['roll', 'flicker'],
  })
  @IsOptional()
  @IsIn(['roll', 'flicker'])
  marqueeShowMode?: 'roll' | 'flicker';

  @ApiProperty({ description: '跑马灯移动速度：60/140/200/270/340' })
  @IsOptional()
  @IsString()
  marqueeSpeed?: string;

  @ApiProperty({ description: '双跑马灯开关：Y-开启 N-关闭', enum: ['Y', 'N'] })
  @IsOptional()
  @IsIn(['Y', 'N'])
  marqueeDoubleEnabled?: 'Y' | 'N';

  @ApiProperty({ description: '水印开关：Y-开启 N-关闭', enum: ['Y', 'N'] })
  @IsOptional()
  @IsIn(['Y', 'N'])
  watermarkEnabled?: 'Y' | 'N';

  @ApiProperty({
    description: '水印类型：fixed-固定值 nickname-用户昵称',
    enum: ['fixed', 'nickname'],
  })
  @IsOptional()
  @IsIn(['fixed', 'nickname'])
  watermarkType?: 'fixed' | 'nickname';

  @ApiProperty({ description: '水印文字（fixed 类型时的内容）' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  watermarkContent?: string;

  @ApiProperty({
    description: '水印字号：small-小 middle-中 large-大',
    enum: ['small', 'middle', 'large'],
  })
  @IsOptional()
  @IsIn(['small', 'middle', 'large'])
  watermarkFontSize?: 'small' | 'middle' | 'large';

  @ApiProperty({ description: '水印透明度，0-100（100 为全透明）' })
  @IsOptional()
  @IsNumber()
  watermarkOpacity?: number;
}

export class UploadVideoItemDto {
  @ApiPropertyOptional({
    description: 'vid, 如果传, 则为替换视频',
  })
  @IsOptional()
  @IsString()
  vid?: string;

  @ApiProperty({
    description: '视频名称',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title: string;

  @ApiProperty({
    description: '文件名称',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  filename: string;

  @ApiProperty({
    description: '视频大小, 单位B(字节)',
  })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  @Min(0)
  size: number;

  @ApiPropertyOptional({
    description: 'tag',
  })
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional({
    description: '课件优化',
  })
  @IsOptional()
  @IsBoolean()
  luping?: boolean;

  @ApiPropertyOptional({
    description: '视频分类id',
  })
  @IsOptional()
  @IsString()
  cataId?: string;

  @ApiPropertyOptional({
    description: '上传页防录屏意图（写入队列 extra.antiRecord）',
    type: () => AntiRecordExtDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AntiRecordExtDto)
  ext?: AntiRecordExtDto;
}

export class UploadVideoDto {
  @ApiProperty({
    description: '上传的视频列表',
    type: () => UploadVideoItemDto,
    isArray: true,
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UploadVideoItemDto)
  videos: UploadVideoItemDto[];

  /**
   * 端来源（D13 / T10）：决定 `upload_video_queue.uploadType` 记 218（小程序）还是 201（PC 网页）。
   * 不传 = PC 网页（既有行为不变）；小程序必须传 `applet`。
   */
  @ApiPropertyOptional({
    description:
      '上传端来源：applet=微信小程序（uploadType 记 218）；不传或 web=PC 网页（记 201，既有行为不变）',
    enum: UploadClient,
  })
  @IsOptional()
  @IsIn([UploadClient.WEB, UploadClient.APPLET])
  uploadClient?: UploadClient;
}

export class UploadVideoSuccessDto {
  @ApiProperty({
    description: '视频id',
  })
  @IsString()
  videoPoolId: string;

  @ApiProperty({
    description: '视频url',
  })
  @IsUrl()
  videoUrl: string;
}

export class UploadVideoFailDto {
  @ApiProperty({
    description: '视频id',
  })
  @IsString()
  videoPoolId: string;

  @ApiProperty({
    description: '失败原因',
  })
  @IsOptional()
  @IsString()
  failReason?: string;
}

export class CancelUploadDto {
  @ApiProperty({
    description: '视频id',
  })
  @IsArray()
  @IsString({ each: true })
  videoPoolIdList: string[];
}

export class HearBearItemDto {
  @ApiProperty({
    description: '视频id',
  })
  @IsString()
  videoPoolId: string;
}

export class UploadHeartBeatDto {
  @ApiProperty({
    description: '心跳列表',
    type: () => HearBearItemDto,
    isArray: true,
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => HearBearItemDto)
  videos: HearBearItemDto[];
}

export class EditVideoDto {
  @ApiProperty({
    description: '视频id',
  })
  @IsString()
  videoPoolId: string;

  @ApiPropertyOptional({
    description: '视频标题',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({
    description: '视频描述',
  })
  @IsOptional()
  @IsString()
  describ?: string;
}

export class ReviewVideoDto {
  @ApiProperty({
    description: '视频池 ID',
  })
  @IsString()
  @IsNotEmpty()
  videoPoolId: string;

  @ApiProperty({
    description: '审核动作：approve-通过 reject-不通过',
    enum: ['approve', 'reject'],
  })
  @IsIn(['approve', 'reject'])
  action: 'approve' | 'reject';

  @ApiPropertyOptional({
    description: '审核备注，不通过时必填',
    maxLength: 80,
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  reason?: string;
}

export class DeleteVideoDto {
  @ApiProperty({
    description: '分类id',
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (value) {
      return Number(value as string | number);
    }
    return undefined;
  })
  @IsNumber()
  cataid?: number;

  @ApiProperty({
    description: '是否删除所有视频',
  })
  @IsBoolean()
  isDeleteAll: boolean;

  @ApiProperty({
    description:
      '视频id, 当isDeleteAll为false时, 代表需要删除的视频列表, 反之亦然',
  })
  @IsArray()
  @IsString({ each: true })
  videoPoolIdList: string[];
}

export class RecoverVideoDto {
  @ApiProperty({
    description: '是否恢复所有视频',
  })
  @IsBoolean()
  isRecoverAll: boolean;

  @ApiProperty({
    description:
      '视频id, 当isRecoverAll为false时, 代表需要删除的视频列表, 反之亦然',
  })
  @IsArray()
  @IsString({ each: true })
  videoPoolIdList: string[];
}

export class GetVideoListDto {
  @ApiProperty({
    description: 'page',
  })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  @Min(0)
  page: number;

  @ApiProperty({
    description: 'size',
  })
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  @Min(0)
  size: number;

  @ApiPropertyOptional({
    description:
      '关键词，默认匹配标题；同时模糊匹配 video_pool_id（支持完整/截断 vid）',
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({
    description: '筛选类型, 默认为title',
    default: 'title',
  })
  @IsOptional()
  @IsString()
  searchType?: string = 'title';

  @ApiPropertyOptional({
    description: '筛选的状态',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  status?: number;

  @ApiPropertyOptional({
    description: '分类ID',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  cataid?: number;

  @ApiPropertyOptional({
    description: '排序条件, 默认为ptime',
    default: 'ptime',
  })
  @IsOptional()
  @IsString()
  order?: string = 'ptime';

  @ApiPropertyOptional({
    description: '是否包含子分类的视频, 默认为true',
    default: true,
  })
  @IsOptional()
  containSubCata?: boolean;

  @ApiPropertyOptional({
    description: '是否排除回收站视频，默认true',
    default: true,
  })
  @IsOptional()
  excludedDeleted?: boolean;
}

export class GetVideoInfoDto {
  @ApiProperty({
    description: '视频id',
    required: true,
  })
  @IsString()
  vid: string;
}

/**
 * DTO representing video view information
 */
export class VideoViewDto {
  @ApiPropertyOptional({
    description: '视频章节大纲开关：Y-开启 N-关闭',
    example: 'N',
  })
  outline_enabled?: 'Y' | 'N';

  @ApiPropertyOptional({
    description: '关联的PDF素材ID',
    example: '3f44c24f-7ed9-48f3-a6f8-95f2f9a2d2d0',
  })
  pdf_material_id?: string;

  @ApiProperty({
    description: '视频池ID',
    example: 'j461a8ced00dd701ef5178f67ecf3431',
  })
  video_pool_id: string;

  @ApiProperty({
    description: '分类ID',
    example: '1',
  })
  cataid?: string;

  @ApiProperty({
    description: '分类树',
    example: '1',
  })
  catatree?: string;

  @ApiProperty({
    description: '用户ID',
    example: 'j461a8ced0',
  })
  userid?: string;

  @ApiProperty({
    description: '视频标题',
    example: 'openart-video_f36f0cce_1751100395393.mp4',
  })
  title?: string;

  @ApiProperty({
    description: '视频标签',
    example: '',
  })
  tag?: string;

  @ApiProperty({
    description: '视频描述',
    example: '',
  })
  describ?: string;

  @ApiProperty({
    description: '外链地址',
    example: '',
  })
  publish_url?: string;

  @ApiProperty({
    description: '管理员ID',
    example: 'j461a8ced0',
  })
  adminid?: string;

  @ApiProperty({
    description: '最后修改时间（时间戳）',
    example: '1753173931407',
  })
  lmodify?: string;

  @ApiProperty({
    description: '发布时间（时间戳）',
    example: '1751540305186',
  })
  ptime?: string;

  @ApiProperty({
    description: '播放次数',
    example: '0',
  })
  times?: string;

  @ApiProperty({
    description: '点赞数',
    example: '0',
  })
  digg?: string;

  @ApiProperty({
    description: '视频状态',
    example: 61,
  })
  status?: number;

  @ApiProperty({
    description: '字段1',
    example: '',
  })
  field1?: string;

  @ApiProperty({
    description: '字段2',
    example: '',
  })
  field2?: string;

  @ApiProperty({
    description: '排序时间',
    example: 0,
  })
  ordertime?: number;

  @ApiProperty({
    description: '视频大小（字节）',
    example: '2488985',
  })
  size?: string;

  @ApiProperty({
    description: '存储类型(ab-阿里云、hw-华为云)',
    example: 'ab',
  })
  storage_type?: string;

  @ApiProperty({
    description: '视频扩展信息',
    type: () => ExtDto,
  })
  ext: ExtDto;
}

export class UpdateWechatPageInfoDto {
  @ApiProperty({ description: '视频ID' })
  @IsString()
  @IsNotEmpty()
  vid: string;

  @ApiProperty({ description: '视频标题' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ description: '视频封面图' })
  @IsOptional()
  @IsString()
  videoCoverImg?: string;

  @ApiPropertyOptional({ description: '视频简介', name: 'intro' })
  @IsString()
  @IsOptional()
  intro?: string;

  @ApiPropertyOptional({
    description: '是否显示观看人数',
    enum: ['Y', 'N'],
    default: 'Y',
  })
  @IsIn(['Y', 'N'])
  @IsOptional()
  showViewersEnabled?: string = 'Y';

  @ApiPropertyOptional({ description: '基础观看人数', default: 0 })
  @IsInt()
  @Transform(({ value }) => (value ? parseInt(String(value), 10) : 0))
  @IsOptional()
  baseViewers?: number = 0;

  @ApiPropertyOptional({
    description: '是否显示点赞数',
    enum: ['Y', 'N'],
    default: 'Y',
  })
  @IsIn(['Y', 'N'])
  @IsOptional()
  showLikesEnabled?: string = 'Y';

  @ApiPropertyOptional({ description: '基础点赞数', default: 0 })
  @IsInt()
  @Transform(({ value }) => (value ? parseInt(String(value), 10) : 0))
  @IsOptional()
  baseLikes?: number = 0;

  @ApiPropertyOptional({ description: 'Logo图片' })
  @IsString()
  @IsOptional()
  logoImage?: string;

  @ApiPropertyOptional({ description: '关联的PDF素材ID' })
  @IsOptional()
  @IsString()
  pdfMaterialId?: string;

  @ApiProperty({
    description: '微信分享标题',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  wechatTitle?: string;

  @ApiProperty({
    description: '微信分享简介',
  })
  @IsOptional()
  @IsString()
  @MaxLength(72)
  wechatIntro?: string;
}

export class UploadImageToOssDto {
  @ApiProperty({ description: '图片格式', default: 'jpg' })
  @IsNotEmpty()
  @IsString()
  @IsIn(['jpg', 'jpeg', 'png'])
  format: 'jpg' | 'jpeg' | 'png';

  @ApiProperty({ description: '图片来源', default: 'video' })
  @IsNotEmpty()
  @IsString()
  source: string;
}

export class VideoCoverUploadDto {
  @ApiProperty({ description: '视频ID' })
  @IsOptional()
  @IsString()
  vid?: string;

  @ApiProperty({ description: '图片格式', default: 'jpg' })
  @IsNotEmpty()
  @IsString()
  @IsIn(['jpg', 'jpeg', 'png'])
  format: 'jpg' | 'jpeg' | 'png';

  // imgType
  @ApiPropertyOptional({
    description: '图片类型',
    default: 'coverimage',
    enum: ['coverimage', 'logo', 'wechatimage', 'watermark'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['coverimage', 'logo', 'wechatimage', 'watermark'])
  imgType?: 'coverimage' | 'logo' | 'wechatimage' | 'watermark';

  @ApiPropertyOptional({
    description: '是否需要鉴黄，Y 表示需要鉴黄，N 或未传则不鉴黄',
    default: 'N',
    enum: ['Y', 'N'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['Y', 'N'])
  needCensor?: 'Y' | 'N' = 'N';
}

export class CheckChangeVideoDto {
  @ApiProperty({
    description: '视频id',
  })
  @IsString()
  vid: string;
}

export class BarcodeDto {
  @ApiProperty({
    description: 'URL，url格式为https://go.plvideo.cn/front/video/view?vid=xxx',
    required: true,
  })
  @IsUrl()
  url: string;
}

export class EditpoolFimageDto {
  @ApiProperty({
    description: '视频id',
  })
  @IsString()
  vid: string;

  @ApiProperty({
    description: '视频封面图',
  })
  @IsString()
  firstImage: string;
}

export class SavePlayProfileDto {
  @ApiPropertyOptional({
    description: '单个视频ID，当设置单个视频时使用',
  })
  @IsOptional()
  @IsString()
  vid?: string;

  @ApiPropertyOptional({
    description: '批量视频ID，当设置批量视频时使用，支持"all"表示所有视频',
  })
  @IsOptional()
  @IsString()
  vids?: string;

  @ApiPropertyOptional({
    description: '播放器名称（单个视频）',
  })
  @IsOptional()
  @IsString()
  playerName?: string;

  @ApiPropertyOptional({
    description: '播放器ID（单个视频）',
  })
  @IsOptional()
  @IsString()
  playerId?: string;

  @ApiPropertyOptional({
    description: '播放器宽度',
  })
  @IsOptional()
  @IsString()
  playerW?: string;

  @ApiPropertyOptional({
    description: '播放器高度',
  })
  @IsOptional()
  @IsString()
  playerH?: string;

  @ApiPropertyOptional({
    description: '自动播放设置（单个视频）',
  })
  @IsOptional()
  @IsString()
  autoplay?: string;

  @ApiPropertyOptional({
    description: '清晰度设置（单个视频）',
  })
  @IsOptional()
  @IsString()
  definition?: string;

  @ApiPropertyOptional({
    description: '播放器名称（批量视频）',
  })
  @IsOptional()
  @IsString()
  playerNamef?: string;

  @ApiPropertyOptional({
    description: '播放器ID（批量视频）',
  })
  @IsOptional()
  @IsString()
  playerIdf?: string;

  @ApiPropertyOptional({
    description: '自动播放设置（批量视频）',
  })
  @IsOptional()
  @IsString()
  autoplayf?: string;

  @ApiPropertyOptional({
    description: '清晰度设置（批量视频）',
  })
  @IsOptional()
  @IsString()
  definitionf?: string;

  @ApiPropertyOptional({
    description: 'SEO友好开关，Y | N',
  })
  @IsOptional()
  @IsString()
  @IsIn(['Y', 'N'])
  seoEnabled?: string;

  @ApiPropertyOptional({
    description: '分类目录ID，用于批量设置时的筛选条件',
    default: 1,
  })
  @IsOptional()
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  cataid?: number = 1;

  @ApiPropertyOptional({
    description: '搜索关键词，用于批量设置时的筛选条件',
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({
    description: '视频状态筛选，用于批量设置时的筛选条件',
  })
  @IsOptional()
  @IsString()
  status1?: string;

  @ApiPropertyOptional({
    description: '搜索类型，用于批量设置时的筛选条件',
    default: 'title',
  })
  @IsOptional()
  @IsString()
  searchType?: string = 'title';

  @ApiPropertyOptional({
    description: '是否包含子分类视频，用于批量设置时的筛选条件',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  containSubCata?: boolean = true;

  @ApiPropertyOptional({
    description: '开始时间，用于批量设置时的时间范围筛选',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  startTime?: number;

  @ApiPropertyOptional({
    description: '结束时间，用于批量设置时的时间范围筛选',
  })
  @IsOptional()
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  endTime?: number;
}

/**
 * modify-video-base 入参 ext：防录屏字段 + 观看密码。
 * 防录屏字段复用 AntiRecordExtDto，避免与 VideoPoolExtDto 默认值冲突。
 */
export class SaveVideoBaseExtDto extends AntiRecordExtDto {
  @ApiProperty({ description: '视频观看密码' })
  @IsOptional()
  @IsString()
  password?: string;
}

export class VideoBasicInfoDto {
  @ApiProperty({
    description: '视频ID',
  })
  videoPoolId: string;

  @ApiProperty({
    description: '视频标题',
  })
  title?: string;

  @ApiProperty({
    description: '视频描述',
    required: false,
  })
  describ?: string;

  @ApiProperty({
    description: '视频封面（小图）',
  })
  coverImage?: string;

  @ApiProperty({
    description: '视频封面（大图）',
  })
  coverImageBig?: string;

  @ApiProperty({
    description: '视频时长（秒）',
  })
  duration?: number;

  @ApiProperty({
    description: '视频时长（格式化）',
  })
  durationFormatted?: string;

  @ApiProperty({
    description: '播放次数',
  })
  playCount?: number;

  @ApiProperty({
    description: '视频状态',
  })
  status?: number;

  @ApiProperty({
    description: '视频简介 HTML（列表接口默认不返回，需 includeIntro=true）',
    required: false,
  })
  intro?: string;

  @ApiProperty({
    description: '关联的PDF素材ID',
    required: false,
  })
  pdfMaterialId?: string | null;

  @ApiProperty({
    description: '关联的PDF素材URL',
    required: false,
  })
  pdfUrl?: string;

  @ApiProperty({
    description: '关联的PDF素材标题',
    required: false,
  })
  pdfTitle?: string;

  @ApiProperty({
    description: '防录屏配置（跑马灯/水印），来自 video_pool.ext',
    required: false,
    type: () => SaveVideoBaseExtDto,
  })
  marquee?: SaveVideoBaseExtDto;
}

export class GetVideosBasicInfoDto {
  @ApiProperty({
    description: '视频ID列表',
    type: String,
    isArray: true,
  })
  @IsArray()
  @IsString({ each: true })
  videoIds: string[];
}

export class SaveVideoBaseDto {
  @ApiProperty({
    description: '视频ID',
  })
  @IsNotEmpty()
  @IsString()
  videoPoolId: string;

  @ApiProperty({
    description: '视频标题',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({
    description: 'ext',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => SaveVideoBaseExtDto)
  ext?: SaveVideoBaseExtDto;
}

export class SharePageFooterSettingUpdateParam {
  /** 长度由业务层校验，避免 ValidationPipe 默认英文提示 */
  @ApiPropertyOptional({ description: '分享页页脚文案，最长12字符' })
  @IsOptional()
  @IsString()
  sharePageFooterContent?: string;

  @ApiPropertyOptional({ description: '分享页页脚链接，最长255字符' })
  @IsOptional()
  @IsString()
  sharePageFooterUrl?: string;

  @ApiPropertyOptional({ description: '是否启用，Y|N', default: 'N' })
  @IsOptional()
  @IsString()
  @IsIn(['Y', 'N'])
  sharePageFooterEnabled?: 'Y' | 'N' = 'N';
}

export class SharePageFooterViewDto {
  @ApiProperty({ description: '是否展示页脚' })
  visible: boolean;

  @ApiProperty({ description: '页脚文案' })
  content: string;

  @ApiProperty({ description: '页脚链接' })
  url: string;
}

export class HostSettingSaveDto {
  @ApiPropertyOptional({ description: '禁用域名，逗号分隔' })
  @IsOptional()
  @IsString()
  disableHost?: string;

  @ApiPropertyOptional({ description: '启用域名，逗号分隔' })
  @IsOptional()
  @IsString()
  enableHost?: string;

  @ApiPropertyOptional({ description: '设置类型' })
  @IsOptional()
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  settingType?: number;
}

export class VideoSettingPostDto {
  @ApiPropertyOptional({ description: '播放器预览时长', default: 180 })
  @IsOptional()
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  previewDuration?: number;

  @ApiPropertyOptional({ description: '播放码率', default: '2' })
  @IsOptional()
  @IsString()
  definition?: string;

  @ApiPropertyOptional({ description: '宽', default: '600' })
  @IsOptional()
  @IsString()
  width?: string;

  @ApiPropertyOptional({ description: '高', default: '0' })
  @IsOptional()
  @IsString()
  height?: string;

  @ApiPropertyOptional({ description: '是否自动播放', default: '0' })
  @IsOptional()
  @IsString()
  autoplay?: string;

  @ApiPropertyOptional({ description: '水印链接' })
  @IsOptional()
  @IsString()
  watermarkurl1?: string;

  @ApiPropertyOptional({ description: '水印状态', default: '0' })
  @IsOptional()
  @IsString()
  watermarkshow?: string;

  @ApiPropertyOptional({ description: '水印位置', default: '2' })
  @IsOptional()
  @IsString()
  watermarklocation?: string;

  @ApiPropertyOptional({ description: '课件优化' })
  @IsOptional()
  @IsString()
  isEdu?: string;

  @ApiPropertyOptional({ description: '视频预览页设置（二维码查看地址）' })
  @IsOptional()
  @IsString()
  closeview?: string;

  @ApiPropertyOptional({ description: '播放授权接口' })
  @IsOptional()
  @IsString()
  validUrl2?: string;

  @ApiPropertyOptional({ description: 'H5播放器' })
  @IsOptional()
  @IsString()
  h5player?: string;

  @ApiPropertyOptional({ description: '是否预加载', default: 'true' })
  @IsOptional()
  @IsString()
  preload?: string;

  @ApiPropertyOptional({ description: '音频编码' })
  @IsOptional()
  @IsString()
  encode_aac?: string;

  @ApiPropertyOptional({ description: '是否自动发布智能字幕', default: 'N' })
  @IsOptional()
  @IsString()
  smartSubtitleAutoApplyEnabled?: string;

  @ApiPropertyOptional({ description: '是否自动创建智能字幕', default: 'N' })
  @IsOptional()
  @IsString()
  autoGenerateSubtitleEnabled?: string;

  @ApiPropertyOptional({ description: '自动创建智能字幕的语言' })
  @IsOptional()
  @IsString()
  autoGenerateSubtitleLanguage?: string;

  @ApiPropertyOptional({ description: '流追踪', default: -1 })
  @IsOptional()
  @Transform(({ value }) => Number(value as string | number))
  @IsNumber()
  traceStream?: number;
}

/**
 * 彻底删除视频DTO
 */
export class DeleteVideosDto {
  @ApiProperty({
    description: '是否删除所有视频',
  })
  @IsBoolean()
  isDeleteAll: boolean;

  @ApiProperty({
    description:
      '视频id, 当isDeleteAll为false时, 代表需要删除的视频列表, 反之亦然',
  })
  @IsArray()
  @IsString({ each: true })
  videoPoolIdList: string[];

  @ApiProperty({
    description: '关键词',
  })
  @IsOptional()
  @IsString()
  keyword?: string;
}
