import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsInt,
  Min,
  IsString,
  IsBoolean,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { VideoBasicInfoDto } from '../../video/dto/video.dto';
import { AccessTypeString } from './create-video-column.dto';

export class QueryVideoColumnDto {
  @ApiProperty({
    description: '页码',
    required: false,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码必须是整数' })
  @Min(1, { message: '页码必须大于0' })
  page?: number = 1;

  @ApiProperty({
    description: '每页数量',
    required: false,
    default: 10,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '每页数量必须是整数' })
  @Min(1, { message: '每页数量必须大于0' })
  pageSize?: number = 10;

  @ApiProperty({
    description: '搜索关键词（支持搜索专栏名称、简介、介绍）',
    required: false,
  })
  @IsOptional()
  @IsString({ message: '关键词必须是字符串' })
  keyword?: string;

  @ApiProperty({
    description: '按账号筛选（超级管理员下钻）',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'userid必须是字符串' })
  userid?: string;

  @ApiProperty({
    description:
      '是否返回视频简介 HTML（intro/describ）。列表页默认 false，避免超大响应导致观看页 SSR/网关偶发截断；播放页需要简介时传 true',
    required: false,
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true' || value === '1')
  @IsBoolean({ message: 'includeIntro 必须是布尔值' })
  includeIntro?: boolean = false;
}

/**
 * 专栏级防录屏配置（管理端详情回显完整对象，§2.2）
 */
export class ColumnAntiRecordResponseDto {
  @ApiProperty({ description: '总开关' })
  enabled: boolean;

  @ApiProperty({ description: '防录屏类型：marquee-跑马灯，watermark-水印' })
  type: string;

  @ApiProperty({ description: '跑马灯内容类型', required: false })
  marqueeType?: string;

  @ApiProperty({ description: '跑马灯固定值内容', required: false })
  marquee?: string;

  @ApiProperty({ description: '跑马灯字号', required: false })
  marqueeFontSize?: number;

  @ApiProperty({ description: '跑马灯字体颜色', required: false })
  marqueeFontColor?: string;

  @ApiProperty({ description: '跑马灯不透明度（0-100）', required: false })
  marqueeOpacity?: number;

  @ApiProperty({ description: '跑马灯显示方式：roll/flicker', required: false })
  marqueeShowMode?: string;

  @ApiProperty({ description: '跑马灯速度档位', required: false })
  marqueeSpeed?: string;

  @ApiProperty({ description: '暗跑马灯：Y/N', required: false })
  marqueeDoubleEnabled?: string;

  @ApiProperty({ description: '水印内容类型', required: false })
  watermarkType?: string;

  @ApiProperty({ description: '水印固定值内容', required: false })
  watermarkContent?: string;

  @ApiProperty({ description: '水印字号：small/middle/large', required: false })
  watermarkFontSize?: string;

  @ApiProperty({ description: '水印透明度（0-100）', required: false })
  watermarkOpacity?: number;
}

/**
 * 观看端最小暴露（§2.3）：只 enabled + contentType，参数不下发观看页
 */
export class ColumnAntiRecordPublicResponseDto {
  @ApiProperty({ description: '专栏防录屏是否开启' })
  enabled: boolean;

  @ApiProperty({
    description: '当前 type 分支下的内容类型；关闭时 null',
    nullable: true,
  })
  contentType: 'fixed' | 'nickname' | 'nicknamePhone' | null;
}

/**
 * 防录屏身份预取 Query（GET video-column/:rid/anti-record-identity，D20/D21）
 * rid 在路径 VideoColumnParamDto；可选 vid 供服务端按 MarqueeService 同口径解析生效配置。
 */
export class AntiRecordIdentityQueryDto {
  @ApiPropertyOptional({
    description:
      '当前播放视频 vid；有则按 MarqueeService 同口径解析生效配置（专栏开启且 vid 属专栏 → 专栏配置，否则 video_pool.ext）；无则仅按专栏配置裁剪（旧客户端兼容）',
    example: 'abcdefghij1234567890',
  })
  @IsOptional()
  @IsString({ message: 'vid 必须是字符串' })
  @Transform(({ value }) => {
    if (value === undefined || value === null) return undefined;
    const s = typeof value === 'string' ? value.trim() : String(value).trim();
    return s === '' ? undefined : s;
  })
  @MaxLength(64, { message: 'vid 长度不能超过 64' })
  vid?: string;
}

/**
 * 防录屏身份串预取响应（§2.3，D3/D4）
 */
export class ColumnAntiRecordIdentityResponseDto {
  @ApiProperty({
    description: '展示名（real_name || nickname，D14）；不含手机号',
  })
  displayName: string;

  @ApiProperty({
    description:
      '手机后四位（不足四位则为全号；无手机为空串）。仅当生效配置的跑马灯或水印类型为 nicknamePhone 时下发，否则为空串（D21）；最终拼接仍由 MarqueeService 按类型决定',
  })
  phoneLast4: string;
}

export class VideoColumnResponseDto {
  @ApiProperty({ description: '专栏ID' })
  columnId: number;

  @ApiProperty({ description: '专栏名称' })
  columnName: string;

  @ApiProperty({ description: '专栏简介', required: false })
  columnIntro?: string;

  @ApiProperty({ description: '专栏封面', required: false })
  coverUrl?: string;

  @ApiProperty({ description: '专栏介绍', required: false })
  columnDesc?: string | null;

  @ApiProperty({ description: '发布渠道' })
  publishChannel: string;

  @ApiProperty({
    description: '上架状态：0-未上架，1-已上架，2-定时上架',
  })
  shelfStatus: number;

  @ApiProperty({ description: '上架时间', required: false })
  shelfAt?: Date | null;

  @ApiProperty({ description: '获取形式：free-免费，password-密码' })
  accessType: AccessTypeString;

  @ApiProperty({
    description:
      '外观风格：white-白色，deepBlue-深蓝，red-红色，gold-金色，whiteSlide-白色(滑动切换)；null/未知值已由服务端归一为 whiteSlide',
  })
  appearanceStyle: string;

  @ApiProperty({
    description:
      '专栏级防录屏配置（需求3）：仅详情路由 GET /video-column/:rid 返回。' +
      '管理端（带 manage token）回显完整对象（§2.2）；公开观看端只含 { enabled, contentType }（§2.3 最小暴露）',
    required: false,
    nullable: true,
    type: () => ColumnAntiRecordResponseDto,
  })
  antiRecord?: ColumnAntiRecordResponseDto | null;

  @ApiProperty({ description: '创建时间' })
  created_at: Date;

  @ApiProperty({ description: '更新时间' })
  updated_at: Date;
}

export class VideoColumnWithIsSubscribedResponseDto extends VideoColumnResponseDto {
  @ApiProperty({ description: '是否已订阅' })
  isSubscribed: boolean;
}

export class VideoColumnWithStatResponseDto extends VideoColumnResponseDto {
  @ApiProperty({ description: '浏览总数' })
  viewCount: number;

  @ApiProperty({ description: '浏览总人数（去重后的观众数）' })
  viewerCount: number;

  @ApiProperty({ description: '订阅量' })
  subscriptionCount: number;

  @ApiProperty({ description: '视频数量' })
  videoCount: number;
}

export class VideoColumnListResponseDto {
  @ApiProperty({
    description: '专栏列表',
    type: () => VideoColumnWithStatResponseDto,
    isArray: true,
  })
  list: VideoColumnWithStatResponseDto[];

  @ApiProperty({ description: '总数' })
  total: number;

  @ApiProperty({ description: '页码' })
  page: number;

  @ApiProperty({ description: '每页数量' })
  pageSize: number;
}

export class IsSubscribedResponseDto {
  @ApiProperty({ description: '是否已订阅' })
  isSubscribed: boolean;
}

export class VideoColumnVideoListResponseItemDto extends VideoBasicInfoDto {
  @ApiProperty({ description: '更新时间' })
  updateTime: Date;

  @ApiProperty({ description: '排序' })
  order: number;

  @ApiProperty({
    description:
      '单视频自身防录屏是否开启（video_pool.ext 的 marquee/watermark 任一 enabled，§2.3）',
    required: false,
  })
  antiRecordEnabled?: boolean;
}

export class VideoColumnVideoListResponseDto {
  @ApiProperty({
    description: '视频列表',
    type: () => VideoColumnVideoListResponseItemDto,
    isArray: true,
  })
  list: VideoColumnVideoListResponseItemDto[];

  @ApiProperty({ description: '总数' })
  total: number;

  @ApiProperty({ description: '页码' })
  page: number;

  @ApiProperty({ description: '每页数量' })
  pageSize: number;
}

export class VideoColumnStatResponseDto {
  @ApiProperty({ description: '浏览总数' })
  viewCount: number;

  @ApiProperty({ description: '浏览总人数（去重后的观众数）' })
  viewerCount: number;

  @ApiProperty({ description: '订阅量' })
  subscriptionCount: number;

  @ApiProperty({ description: '当前信息采集总数' })
  formRecordCount: number;

  @ApiProperty({ description: '视频数量' })
  videoCount: number;
}

export class VideoBasicInfoWithViewCountDto extends VideoColumnVideoListResponseItemDto {
  @ApiProperty({ description: '视频浏览数' })
  viewCount: number;

  @ApiProperty({ description: '视频访客数' })
  viewerCount: number;
}

export class VideoColumnVideoListWithViewerCountResponseDto {
  @ApiProperty({
    description: '视频列表（包含浏览数）',
    type: () => VideoBasicInfoWithViewCountDto,
    isArray: true,
  })
  list: VideoBasicInfoWithViewCountDto[];

  @ApiProperty({ description: '总数' })
  total: number;

  @ApiProperty({ description: '页码' })
  page: number;

  @ApiProperty({ description: '每页数量' })
  pageSize: number;
}

export class SubscribedViewerInfoDto {
  @ApiProperty({ description: '头像URL' })
  avatar: string;

  @ApiProperty({ description: '昵称' })
  nickname: string;

  @ApiProperty({ description: '微信OpenID' })
  wechatOpenId: string;

  @ApiProperty({ description: '手机号' })
  phone: string;

  @ApiProperty({ description: '邮箱' })
  email: string;

  @ApiProperty({ description: '观众ID' })
  viewerId: string;

  @ApiProperty({ description: '订阅时间' })
  subscribeAt: Date;

  @ApiProperty({ description: '观看视频个数' })
  videoCount: number;
}

export class SubscribedViewerListResponseDto {
  @ApiProperty({
    description: '订阅观众列表',
    type: () => SubscribedViewerInfoDto,
    isArray: true,
  })
  list: SubscribedViewerInfoDto[];

  @ApiProperty({ description: '总数' })
  total: number;

  @ApiProperty({ description: '页码' })
  page: number;

  @ApiProperty({ description: '每页数量' })
  pageSize: number;
}

export class ViewerStatResponseDto {
  @ApiProperty({ description: '观看的视频数量' })
  watchedVideoCount: number;

  @ApiProperty({ description: '订阅的专栏数' })
  subscribedColumnCount: number;

  @ApiProperty({
    description: '信息登记记录数（该观众在您专栏下的表单提交条数）',
  })
  formRecordCount: number;
}

export class SubscribedColumnInfoDto {
  @ApiProperty({ description: '专栏ID' })
  columnId: number;

  @ApiProperty({ description: '专栏名称' })
  columnName: string;

  @ApiProperty({ description: '专栏封面', required: false })
  coverUrl?: string;

  @ApiProperty({ description: '上架时间', required: false })
  shelfAt?: Date | null;

  @ApiProperty({ description: '订阅量' })
  subscriptionCount: number;

  @ApiProperty({ description: '视频数量' })
  videoCount: number;

  @ApiProperty({ description: '是否上架' })
  isShelf: boolean;

  @ApiProperty({ description: '订阅时间' })
  subscribedAt: Date;
}

export class SubscribedColumnListResponseDto {
  @ApiProperty({
    description: '订阅专栏列表',
    type: () => SubscribedColumnInfoDto,
    isArray: true,
  })
  list: SubscribedColumnInfoDto[];

  @ApiProperty({ description: '总数' })
  total: number;

  @ApiProperty({ description: '页码' })
  page: number;

  @ApiProperty({ description: '每页数量' })
  pageSize: number;
}
